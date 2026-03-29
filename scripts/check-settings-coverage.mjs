import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const coverageDirectory = path.join(repoRoot, "coverage", "settings");
const summaryPath = path.join(coverageDirectory, "coverage-summary.json");
const threshold = 90;

const collectCoverageFrom = [
  "src/app/settings/about.tsx",
  "src/app/settings/appearance.tsx",
  "src/app/settings/gallery.tsx",
  "src/app/settings/licenses.tsx",
  "src/app/settings/observation.tsx",
  "src/app/settings/processing.tsx",
  "src/app/settings/storage.tsx",
  "src/app/settings/viewer.tsx",
  "src/components/settings/SettingsCategoryCard.tsx",
  "src/components/settings/SettingsHeader.tsx",
  "src/components/settings/SettingsHubScreen.tsx",
  "src/components/settings/SettingsSection.tsx",
];

const testTargets = [
  "src/app/(tabs)/__tests__/settings.test.tsx",
  "src/app/settings/__tests__",
  "src/components/settings/__tests__",
  "src/components/settings/processing/__tests__",
];

rmSync(coverageDirectory, { recursive: true, force: true });

const jestBinary = path.join(repoRoot, "node_modules", "jest", "bin", "jest.js");
const jestArgs = [
  "--runInBand",
  "--coverage",
  "--coverageDirectory",
  coverageDirectory,
  "--coverageReporters=json-summary",
  "--coverageReporters=text-summary",
  ...collectCoverageFrom.flatMap((target) => ["--collectCoverageFrom", target]),
  ...testTargets,
];

const jestOptions = {
  cwd: repoRoot,
  stdio: "inherit",
};

const jestResult = spawnSync(process.execPath, [jestBinary, ...jestArgs], jestOptions);

if (jestResult.error) {
  console.error(jestResult.error.message);
  process.exit(1);
}

if (jestResult.status !== 0) {
  process.exit(jestResult.status ?? 1);
}

if (!existsSync(summaryPath)) {
  console.error(`Missing coverage summary at ${summaryPath}`);
  process.exit(1);
}

const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
const total = summary.total ?? {};
const metrics = {
  statements: total.statements?.pct ?? 0,
  branches: total.branches?.pct ?? 0,
  functions: total.functions?.pct ?? 0,
  lines: total.lines?.pct ?? 0,
};

const failures = Object.entries(metrics).filter(([, pct]) => pct < threshold);

if (failures.length > 0) {
  console.error(`Settings coverage threshold failed (required ${threshold}%):`);
  failures.forEach(([metric, pct]) => {
    console.error(`- ${metric}: ${pct}%`);
  });
  process.exit(1);
}

console.log(
  `Settings coverage passed: statements ${metrics.statements}%, branches ${metrics.branches}%, functions ${metrics.functions}%, lines ${metrics.lines}%`,
);
