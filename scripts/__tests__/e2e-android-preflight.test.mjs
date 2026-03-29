import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  evaluatePreflight,
  loadE2EProjectConfig,
  parseAdbDevices,
} from "../e2e-android-preflight.mjs";

test("parseAdbDevices keeps only ready adb devices", () => {
  const devices = parseAdbDevices(`
List of devices attached
emulator-5554	device
R58N1234ABC	unauthorized

`);

  assert.deepEqual(devices, [{ serial: "emulator-5554", state: "device" }]);
});

test("loadE2EProjectConfig reads app ids and bootstrap sentinel from project files", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cobalt-e2e-config-"));

  fs.mkdirSync(path.join(root, "android", "app"), { recursive: true });
  fs.mkdirSync(path.join(root, ".maestro", "flows", "common"), { recursive: true });
  fs.mkdirSync(path.join(root, ".maestro", "suites"), { recursive: true });

  fs.writeFileSync(
    path.join(root, "app.json"),
    JSON.stringify({ expo: { android: { package: "com.example.app" } } }),
  );
  fs.writeFileSync(
    path.join(root, "eas.json"),
    JSON.stringify({ build: { "e2e-test": { env: { EXPO_PUBLIC_E2E: "1" } } } }),
  );
  fs.writeFileSync(
    path.join(root, "android", "app", "build.gradle"),
    "android { defaultConfig { applicationId 'com.example.app' } }",
  );
  fs.writeFileSync(
    path.join(root, ".maestro", "flows", "common", "bootstrap.yaml"),
    "appId: com.example.app\n---\n- extendedWaitUntil:\n    visible:\n      id: e2e-bootstrap-ready\n",
  );
  fs.writeFileSync(
    path.join(root, ".maestro", "suites", "all-pages.yaml"),
    "appId: com.example.app\n---\n- runFlow: ../flows/pages/root__index.yaml\n",
  );

  const config = loadE2EProjectConfig(root);

  assert.equal(config.expectedAppId, "com.example.app");
  assert.equal(config.androidApplicationId, "com.example.app");
  assert.equal(config.e2eEnvValue, "1");
  assert.equal(config.bootstrapSentinelId, "e2e-bootstrap-ready");
  assert.equal(config.maestroAppIds.length, 2);
});

test("evaluatePreflight reports categorized failures for missing tools and app installation", () => {
  const result = evaluatePreflight(
    {
      expectedAppId: "com.example.app",
      androidApplicationId: "com.example.app",
      e2eEnvValue: "1",
      bootstrapSentinelId: "e2e-bootstrap-ready",
      maestroAppIds: [
        { file: ".maestro/flows/common/bootstrap.yaml", appId: "com.example.app" },
        { file: ".maestro/suites/all-pages.yaml", appId: "com.example.app" },
      ],
    },
    {
      maestroVersion: null,
      adbVersion: "Android Debug Bridge version 1.0.41",
      devices: [{ serial: "emulator-5554", state: "device" }],
      installedPackages: [],
    },
  );

  assert.equal(result.ok, false);
  assert.deepEqual(
    result.failures.map((failure) => failure.category),
    ["missing_tool", "app_not_installed"],
  );
});
