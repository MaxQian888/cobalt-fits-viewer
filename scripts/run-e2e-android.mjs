import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runCommand, runPreflight } from "./e2e-android-preflight.mjs";
import { checkE2ERouteParity } from "./e2e-route-parity.mjs";

const SMOKE_SUITE_PATH = ".maestro/suites/smoke.yaml";
const FULL_SUITE_PATH = ".maestro/suites/all-pages.yaml";

export function buildExecutionPlan(mode = "full") {
  const plan = [
    { id: "parity" },
    { id: "preflight" },
    { id: "smoke", suitePath: SMOKE_SUITE_PATH, resultDir: ".maestro/results/smoke" },
  ];

  if (mode === "smoke") {
    return plan;
  }

  if (mode === "full" || mode === "ci") {
    return [
      ...plan,
      { id: "full", suitePath: FULL_SUITE_PATH, resultDir: ".maestro/results/full" },
    ];
  }

  throw new Error(`Unsupported e2e android mode: ${mode}`);
}

function runOrThrow(command, args, root, label, options = {}) {
  const result = runCommand(command, args, { cwd: root, shell: options.shell });
  if (result.ok) {
    return result;
  }

  const output = [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join("\n");
  throw new Error(`${label} failed.\n${output}`.trim());
}

function defaultRunParity({ root }) {
  const result = checkE2ERouteParity(root);
  if (
    result.missing.length > 0 ||
    result.extra.length > 0 ||
    result.missingLandscapeRouteEntries.length > 0 ||
    result.missingLandscapeFlows.length > 0
  ) {
    throw new Error("Route parity failed.");
  }
}

function defaultRunPreflight({ root }) {
  const result = runPreflight({ root });
  if (!result.ok) {
    throw new Error("Android e2e preflight failed.");
  }
}

function defaultRunSuite(stage, { root, mode }) {
  const args =
    mode === "ci"
      ? ["test", "--format", "junit", "--output", stage.resultDir, stage.suitePath]
      : ["test", stage.suitePath];

  if (mode === "ci") {
    fs.mkdirSync(path.join(root, stage.resultDir), { recursive: true });
  }

  runOrThrow("maestro", args, root, `Maestro ${stage.id} suite`);
}

export async function runE2EAndroid(options = {}) {
  const mode = options.mode ?? "full";
  const root = options.root ?? process.cwd();
  const runParity = options.runParity ?? defaultRunParity;
  const runPreflightStep = options.runPreflight ?? defaultRunPreflight;
  const runSuite = options.runSuite ?? defaultRunSuite;
  const plan = buildExecutionPlan(mode);

  for (const stage of plan) {
    if (stage.id === "parity") {
      await runParity({ root, mode, stage });
      continue;
    }

    if (stage.id === "preflight") {
      await runPreflightStep({ root, mode, stage });
      continue;
    }

    await runSuite(stage, { root, mode });
  }

  return { plan };
}

function parseArgs(argv = process.argv.slice(2)) {
  const modeFlag = argv.find((arg) => arg.startsWith("--mode="));
  return {
    mode: modeFlag ? modeFlag.slice("--mode=".length) : "full",
  };
}

function isDirectExecution() {
  const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
  return entryPath === path.resolve(fileURLToPath(import.meta.url));
}

if (isDirectExecution()) {
  const { mode } = parseArgs();
  runE2EAndroid({ mode }).catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  });
}
