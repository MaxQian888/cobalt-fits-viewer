import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const DEFAULT_E2E_PROFILE = "e2e-test";
export const DEFAULT_BOOTSTRAP_SENTINEL_ID = "e2e-bootstrap-ready";

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function toPosix(filePath) {
  return filePath.split(path.sep).join("/");
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) {
    return out;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, out);
      continue;
    }
    out.push(fullPath);
  }

  return out;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function extractYamlAppId(text) {
  const match = text.match(/^appId:\s*(.+)$/m);
  return match ? match[1].trim() : null;
}

function extractBootstrapSentinelId(text) {
  const match = text.match(/id:\s*([A-Za-z0-9_.-]+)/);
  return match ? match[1].trim() : null;
}

function summarizeFiles(files, limit = 5) {
  if (files.length <= limit) {
    return files.join(", ");
  }

  const shown = files.slice(0, limit);
  return `${shown.join(", ")} (+${files.length - limit} more)`;
}

export function parseAdbDevices(output) {
  return output
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [serial, state] = line.split(/\s+/, 2);
      return { serial, state };
    })
    .filter((device) => device.serial && device.state === "device");
}

export function parseInstalledPackages(output) {
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^package:/, ""))
    .filter(Boolean);
}

export function resolveAdbCommand(env = process.env) {
  const executable = process.platform === "win32" ? "adb.exe" : "adb";
  const candidates = unique([
    env.COBALT_ANDROID_ADB_PATH,
    env.ANDROID_SDK_ROOT ? path.join(env.ANDROID_SDK_ROOT, "platform-tools", executable) : null,
    env.ANDROID_HOME ? path.join(env.ANDROID_HOME, "platform-tools", executable) : null,
    env.LOCALAPPDATA
      ? path.join(env.LOCALAPPDATA, "Android", "Sdk", "platform-tools", executable)
      : null,
    executable,
  ]);

  for (const candidate of candidates) {
    if (candidate === executable || fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return executable;
}

export function loadE2EProjectConfig(root = process.cwd()) {
  const appJson = readJson(path.join(root, "app.json"));
  const easJson = readJson(path.join(root, "eas.json"));
  const androidBuildGradle = readText(path.join(root, "android", "app", "build.gradle"));
  const bootstrapPath = path.join(root, ".maestro", "flows", "common", "bootstrap.yaml");
  const bootstrapText = readText(bootstrapPath);
  const maestroRoot = path.join(root, ".maestro");
  const maestroFiles = walkFiles(maestroRoot).filter(
    (filePath) => filePath.endsWith(".yaml") || filePath.endsWith(".yml"),
  );

  const maestroAppIds = maestroFiles
    .map((filePath) => {
      const appId = extractYamlAppId(readText(filePath));
      if (!appId) {
        return null;
      }

      return {
        file: toPosix(path.relative(root, filePath)),
        appId,
      };
    })
    .filter(Boolean);

  const applicationIdMatch = androidBuildGradle.match(/applicationId\s+['"]([^'"]+)['"]/);

  return {
    expectedAppId: appJson?.expo?.android?.package ?? null,
    androidApplicationId: applicationIdMatch ? applicationIdMatch[1] : null,
    e2eEnvValue: easJson?.build?.[DEFAULT_E2E_PROFILE]?.env?.EXPO_PUBLIC_E2E ?? null,
    bootstrapSentinelId: extractBootstrapSentinelId(bootstrapText),
    maestroAppIds,
  };
}

export function evaluatePreflight(config, runtimeState) {
  const passes = [];
  const failures = [];

  const addPass = (summary) => {
    passes.push({ summary });
  };

  const addFailure = (category, summary, remediation) => {
    failures.push({ category, summary, remediation });
  };

  if (runtimeState.maestroVersion) {
    addPass(`Maestro CLI is available (${runtimeState.maestroVersion}).`);
  } else if (runtimeState.maestroError) {
    addFailure(
      "tool_runtime_error",
      `Maestro CLI command failed to execute (${runtimeState.maestroCommand}).`,
      `Fix the Maestro CLI runtime error and rerun preflight. Latest error: ${runtimeState.maestroError}`,
    );
  } else {
    addFailure(
      "missing_tool",
      "Maestro CLI is not available on PATH.",
      "Install Maestro and verify `maestro --version` succeeds before running Android E2E.",
    );
  }

  if (runtimeState.adbVersion) {
    addPass(`adb is available (${runtimeState.adbCommand}).`);
  } else if (runtimeState.adbError) {
    addFailure(
      "tool_runtime_error",
      `adb command failed to execute (${runtimeState.adbCommand}).`,
      `Fix the adb runtime error and rerun preflight. Latest error: ${runtimeState.adbError}`,
    );
  } else {
    addFailure(
      "missing_tool",
      "adb is not available on PATH.",
      "Install Android Platform Tools and verify `adb version` succeeds before running Android E2E.",
    );
  }

  if (!config.expectedAppId) {
    addFailure(
      "invalid_config",
      "app.json is missing `expo.android.package`.",
      "Set `expo.android.package` so Android builds and Maestro appId checks share a single package name.",
    );
  }

  if (!config.androidApplicationId) {
    addFailure(
      "invalid_config",
      "android/app/build.gradle is missing `applicationId`.",
      "Set `applicationId` in `android/app/build.gradle` to match `app.json`.",
    );
  }

  if (
    config.expectedAppId &&
    config.androidApplicationId &&
    config.expectedAppId === config.androidApplicationId
  ) {
    addPass("Android package id matches between app.json and android/app/build.gradle.");
  } else if (config.expectedAppId && config.androidApplicationId) {
    addFailure(
      "package_mismatch",
      `Android package mismatch: app.json uses ${config.expectedAppId}, build.gradle uses ${config.androidApplicationId}.`,
      "Keep `expo.android.package` and `applicationId` identical before running Maestro.",
    );
  }

  const mismatchedMaestroFiles = config.maestroAppIds.filter(
    (entry) => config.expectedAppId && entry.appId !== config.expectedAppId,
  );

  if (config.expectedAppId && mismatchedMaestroFiles.length === 0) {
    addPass("Maestro flows and suites use the configured Android app id.");
  } else if (mismatchedMaestroFiles.length > 0) {
    addFailure(
      "package_mismatch",
      `Maestro appId drift detected in ${summarizeFiles(
        mismatchedMaestroFiles.map((entry) => entry.file),
      )}.`,
      "Update all `.maestro/**/*.yaml` `appId` values to match `expo.android.package`.",
    );
  }

  if (config.e2eEnvValue === "1") {
    addPass(`EAS profile \`${DEFAULT_E2E_PROFILE}\` enables EXPO_PUBLIC_E2E=1.`);
  } else {
    addFailure(
      "invalid_config",
      `EAS profile \`${DEFAULT_E2E_PROFILE}\` does not set EXPO_PUBLIC_E2E=1.`,
      "Set `build.e2e-test.env.EXPO_PUBLIC_E2E` to `1` in `eas.json` so Android E2E builds boot deterministic seeded state.",
    );
  }

  if (config.bootstrapSentinelId === DEFAULT_BOOTSTRAP_SENTINEL_ID) {
    addPass("Bootstrap flow waits for the deterministic e2e-ready sentinel.");
  } else {
    addFailure(
      "invalid_config",
      `Bootstrap flow is missing sentinel ${DEFAULT_BOOTSTRAP_SENTINEL_ID}.`,
      "Keep `.maestro/flows/common/bootstrap.yaml` waiting on `e2e-bootstrap-ready` before any assertions run.",
    );
  }

  if (runtimeState.adbVersion && runtimeState.devices.length > 0) {
    addPass(
      `adb can see ready Android device(s): ${runtimeState.devices
        .map((device) => device.serial)
        .join(", ")}.`,
    );
  } else if (runtimeState.adbVersion) {
    addFailure(
      "no_device",
      "No adb-ready Android emulator/device is connected.",
      "Start an emulator or connect a device until `adb devices` shows at least one entry in `device` state.",
    );
  }

  if (
    config.expectedAppId &&
    runtimeState.devices.length > 0 &&
    runtimeState.installedPackages.includes(config.expectedAppId)
  ) {
    addPass(`Package ${config.expectedAppId} is installed on the connected Android device.`);
  } else if (config.expectedAppId && runtimeState.devices.length > 0) {
    addFailure(
      "app_not_installed",
      `Package ${config.expectedAppId} is not installed on the connected Android device.`,
      "Install an E2E-enabled Android build first, for example an `e2e-test` APK or a local Android build created with EXPO_PUBLIC_E2E=1.",
    );
  }

  return {
    ok: failures.length === 0,
    passes,
    failures,
  };
}

export function formatPreflightReport(result) {
  const lines = [];

  for (const pass of result.passes) {
    lines.push(`[pass] ${pass.summary}`);
  }

  for (const failure of result.failures) {
    lines.push(`[fail:${failure.category}] ${failure.summary}`);
    lines.push(`  remediation: ${failure.remediation}`);
  }

  return lines.join("\n");
}

export function runCommand(command, args = [], options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? process.cwd(),
    encoding: "utf8",
    shell: options.shell ?? (process.platform === "win32" && !path.isAbsolute(command)),
    stdio: "pipe",
  });

  return {
    ok: result.status === 0,
    code: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    error: result.error ?? null,
  };
}

export function collectRuntimeState(commandRunner, expectedAppId) {
  const maestroCommand = process.env.COBALT_MAESTRO_CLI_PATH || "maestro";
  const adbCommand = resolveAdbCommand();
  const maestroVersionResult = commandRunner(maestroCommand, ["--version"]);
  const adbVersionResult = commandRunner(adbCommand, ["version"]);

  let devices = [];
  if (adbVersionResult.ok) {
    const devicesResult = commandRunner(adbCommand, ["devices"]);
    if (devicesResult.ok) {
      devices = parseAdbDevices(devicesResult.stdout);
    }
  }

  let installedPackages = [];
  if (adbVersionResult.ok && devices.length > 0 && expectedAppId) {
    const packagesResult = commandRunner(adbCommand, [
      "shell",
      "pm",
      "list",
      "packages",
      expectedAppId,
    ]);
    if (packagesResult.ok) {
      installedPackages = parseInstalledPackages(packagesResult.stdout);
    }
  }

  return {
    maestroCommand,
    maestroVersion: maestroVersionResult.ok ? maestroVersionResult.stdout.trim() : null,
    maestroError: maestroVersionResult.error?.message || maestroVersionResult.stderr.trim() || null,
    adbCommand,
    adbVersion: adbVersionResult.ok ? adbVersionResult.stdout.trim() : null,
    adbError: adbVersionResult.error?.message || adbVersionResult.stderr.trim() || null,
    devices,
    installedPackages,
  };
}

export function runPreflight(options = {}) {
  const root = options.root ?? process.cwd();
  const commandRunner =
    options.commandRunner ?? ((command, args) => runCommand(command, args, { cwd: root }));
  const config = loadE2EProjectConfig(root);
  const runtimeState = collectRuntimeState(commandRunner, config.expectedAppId);
  const result = evaluatePreflight(config, runtimeState);

  if (!options.silent) {
    const report = formatPreflightReport(result);
    if (report) {
      const write = result.ok
        ? process.stdout.write.bind(process.stdout)
        : process.stderr.write.bind(process.stderr);
      write(`${report}\n`);
    }
  }

  return result;
}

function isDirectExecution() {
  const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
  return entryPath === path.resolve(fileURLToPath(import.meta.url));
}

if (isDirectExecution()) {
  const result = runPreflight();
  process.exit(result.ok ? 0 : 1);
}
