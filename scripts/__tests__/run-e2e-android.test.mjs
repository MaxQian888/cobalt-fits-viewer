import assert from "node:assert/strict";
import test from "node:test";

import { buildExecutionPlan, runE2EAndroid } from "../run-e2e-android.mjs";

test("buildExecutionPlan includes smoke before full suite in full mode", () => {
  const plan = buildExecutionPlan("full");

  assert.deepEqual(
    plan.map((stage) => stage.id),
    ["parity", "preflight", "smoke", "full"],
  );
});

test("buildExecutionPlan keeps ci outputs separate from local mode", () => {
  const plan = buildExecutionPlan("ci");

  assert.equal(plan[2].resultDir, ".maestro/results/smoke");
  assert.equal(plan[3].resultDir, ".maestro/results/full");
});

test("runE2EAndroid executes parity, preflight, smoke, and full stages in order", async () => {
  const executed = [];

  await runE2EAndroid({
    mode: "full",
    runParity: async () => {
      executed.push("parity");
    },
    runPreflight: async () => {
      executed.push("preflight");
    },
    runSuite: async (stage) => {
      executed.push(stage.id);
    },
  });

  assert.deepEqual(executed, ["parity", "preflight", "smoke", "full"]);
});
