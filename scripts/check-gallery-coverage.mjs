import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const ROOT = process.cwd();
const TARGET_FILE = "src/app/(tabs)/gallery.tsx";
const TARGET_GLOB = "src/app/\\(tabs\\)/gallery.tsx";
const TARGET_TEST = "src/app/(tabs)/__tests__/gallery.test.tsx";
const THRESHOLD = 90;
const COVERAGE_DIR = path.join(ROOT, "coverage", "gallery");
const SUMMARY_PATH = path.join(COVERAGE_DIR, "coverage-summary.json");
const jestBin = require.resolve("jest/bin/jest");

fs.rmSync(COVERAGE_DIR, { recursive: true, force: true });

const result = spawnSync(
  process.execPath,
  [
    jestBin,
    "--runInBand",
    "--coverage",
    "--coverageReporters=json-summary",
    "--coverageReporters=text",
    `--coverageDirectory=${COVERAGE_DIR}`,
    `--collectCoverageFrom=${TARGET_GLOB}`,
    "--runTestsByPath",
    TARGET_TEST,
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
const targetEntry = Object.entries(summary).find(([key]) => {
  const normalized = key.split("\\").join("/");
  return normalized.endsWith(TARGET_FILE);
});

if (!targetEntry) {
  console.error(`Coverage summary did not include ${TARGET_FILE}`);
  const availableEntries = Object.keys(summary)
    .map((key) => key.split("\\").join("/"))
    .join(", ");
  console.error(
    `Available coverage entries: ${availableEntries.length > 0 ? availableEntries : "(none)"}`,
  );
  process.exit(1);
}

const [, metrics] = targetEntry;
const checks = ["statements", "branches", "functions", "lines"];
const failures = checks
  .map((check) => ({ check, pct: metrics[check]?.pct ?? 0 }))
  .filter((item) => item.pct < THRESHOLD);

if (failures.length > 0) {
  console.error(`Coverage gate failed for ${TARGET_FILE}. Required: ${THRESHOLD}%`);
  console.error(`Coverage summary: ${SUMMARY_PATH}`);
  for (const failure of failures) {
    console.error(`- ${failure.check}: ${failure.pct}%`);
  }
  process.exit(1);
}

console.log(`Coverage gate passed for ${TARGET_FILE} at ${THRESHOLD}%+.`);
