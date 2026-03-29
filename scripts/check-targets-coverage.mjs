import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const ROOT = process.cwd();
const COVERAGE_DIR = path.join(ROOT, "coverage", "targets");
const SUMMARY_PATH = path.join(COVERAGE_DIR, "coverage-summary.json");
const THRESHOLD = 90;
const jestBin = require.resolve("jest/bin/jest");

const coverageTargets = [
  {
    file: "src/app/(tabs)/targets.tsx",
    glob: "src/app/\\(tabs\\)/targets.tsx",
  },
  {
    file: "src/app/target/[id].tsx",
    glob: "src/app/target/\\[id\\].tsx",
  },
  {
    file: "src/app/target/stats.tsx",
    glob: "src/app/target/stats.tsx",
  },
];

const testTargets = [
  "src/app/(tabs)/__tests__/targets.test.tsx",
  "src/app/target/__tests__/[id].test.tsx",
  "src/app/target/__tests__/stats.test.tsx",
];

fs.rmSync(COVERAGE_DIR, { recursive: true, force: true });

const result = spawnSync(
  process.execPath,
  [
    jestBin,
    "--runInBand",
    "--coverage",
    "--coverageReporters=json-summary",
    "--coverageReporters=text-summary",
    `--coverageDirectory=${COVERAGE_DIR}`,
    ...coverageTargets.flatMap((target) => [`--collectCoverageFrom=${target.glob}`]),
    "--runTestsByPath",
    ...testTargets,
  ],
  {
    cwd: ROOT,
    stdio: "inherit",
  },
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

if (!fs.existsSync(SUMMARY_PATH)) {
  console.error(`Coverage summary not found at ${SUMMARY_PATH}`);
  process.exit(1);
}

const summary = JSON.parse(fs.readFileSync(SUMMARY_PATH, "utf8"));
const checks = ["statements", "branches", "functions", "lines"];
const failures = [];

for (const target of coverageTargets) {
  const entry = Object.entries(summary).find(([key]) => {
    const normalized = key.split("\\").join("/");
    return normalized.endsWith(target.file);
  });

  if (!entry) {
    failures.push({
      file: target.file,
      metric: "coverage",
      pct: 0,
      reason: "missing from coverage summary",
    });
    continue;
  }

  const [, metrics] = entry;
  for (const check of checks) {
    const pct = metrics[check]?.pct ?? 0;
    if (pct < THRESHOLD) {
      failures.push({ file: target.file, metric: check, pct });
    }
  }
}

if (failures.length > 0) {
  console.error(`Observation-target coverage gate failed. Required: ${THRESHOLD}%`);
  for (const failure of failures) {
    const suffix = failure.reason ? ` (${failure.reason})` : "";
    console.error(`- ${failure.file} :: ${failure.metric}: ${failure.pct}%${suffix}`);
  }
  process.exit(1);
}

console.log(`Observation-target coverage gate passed for ${coverageTargets.length} route files.`);
