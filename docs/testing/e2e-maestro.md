# Maestro E2E (Android)

## Scope

- Route-level E2E for all non-layout route files under `src/app`.
- One Maestro flow per route file in `.maestro/flows/pages` (34 flows).
- Cross-route user journey flows in `.maestro/flows/journeys` (6 flows).
- Common reusable subflows in `.maestro/flows/common`.
- Aggregated suites in `.maestro/suites/all-pages.yaml` and `.maestro/suites/smoke.yaml`.

## Prerequisites

- Android emulator or device available for local runs.
- Maestro CLI installed (`maestro --version`).
- Android Platform Tools installed (`adb version`).
- An Android emulator or device visible to `adb devices`.
- An Android build for package `com.maxqian888sorganization.cobaltfitsviewer` already installed on that device.
- `eas.json` profile `e2e-test` must keep `EXPO_PUBLIC_E2E=1`.
- If `adb` is not on PATH, preflight will also probe the standard SDK location under `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`; override with `COBALT_ANDROID_ADB_PATH` when needed.

## Environment

- E2E mode is enabled with `EXPO_PUBLIC_E2E=1`.
- In E2E mode:
  - Onboarding is skipped.
  - Deterministic seed data is injected (`src/e2e/seed/fullScenario.ts`).
  - `e2e-bootstrap-ready` sentinel is rendered.

## Commands

| Command                                                       | Description                                                                                                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm e2e:android:preflight`                                  | Validates Maestro CLI, adb visibility, appId/package consistency, installed app presence, and deterministic bootstrap contract.                               |
| `pnpm e2e:parity`                                             | Validates route-to-flow 1:1 mapping.                                                                                                                          |
| `pnpm e2e:android:smoke`                                      | Runs `parity → preflight → smoke suite`.                                                                                                                      |
| `pnpm e2e:android`                                            | Runs `parity → preflight → smoke suite → full suite`.                                                                                                         |
| `pnpm e2e:android:ci`                                         | CI-equivalent contract; runs the same staged flow and writes JUnit output to `.maestro/results/smoke` and `.maestro/results/full`.                            |
| `maestro test .maestro/flows/pages/tabs__gallery.yaml`        | Run gallery page flow only.                                                                                                                                   |
| `maestro test .maestro/flows/journeys/gallery-to-viewer.yaml` | Run gallery-originated journey flow only.                                                                                                                     |
| `pnpm test:targets`                                           | Runs the observation-target route Jest suites.                                                                                                                |
| `pnpm test:targets:coverage`                                  | Enforces 90% statements, branches, functions, and lines coverage for `src/app/(tabs)/targets.tsx`, `src/app/target/[id].tsx`, and `src/app/target/stats.tsx`. |
| `pnpm test:observation-history`                               | Runs focused observation-history Jest suites for `ObservationTimeline` and `target/[id]`.                                                                     |
| `pnpm test:observation-history:coverage`                      | Enforces 90% statements, branches, functions, and lines coverage for `src/components/targets/ObservationTimeline.tsx` and `src/app/target/[id].tsx`.          |
| `pnpm test:gallery:coverage`                                  | Runs the gallery route Jest coverage gate and enforces a 90% minimum for `src/app/(tabs)/gallery.tsx`.                                                        |

## File Structure

```
.maestro/
├── flows/
│   ├── common/           # Reusable subflows
│   │   ├── bootstrap.yaml
│   │   ├── navigate-to-gallery.yaml
│   │   └── navigate-to-settings.yaml
│   ├── journeys/         # Cross-route user journey flows
│   │   ├── edit-workflow.yaml
│   │   ├── gallery-to-viewer.yaml
│   │   ├── observation-plan-workflow.yaml
│   │   ├── session-workflow.yaml
│   │   ├── settings-navigation.yaml
│   │   └── target-workflow.yaml
│   └── pages/            # Per-route page flows (34 files)
│       ├── root__index.yaml
│       ├── tabs__*.yaml
│       └── ...
└── suites/
    ├── smoke.yaml        # Journey-only smoke suite
    └── all-pages.yaml    # Full page + journey suite
```

## File Naming Rule

| Route                                | Flow filename                       |
| ------------------------------------ | ----------------------------------- |
| `src/app/index.tsx`                  | `root__index.yaml`                  |
| `src/app/(tabs)/gallery.tsx`         | `tabs__gallery.yaml`                |
| `src/app/astrometry/result/[id].tsx` | `astrometry__result__param_id.yaml` |
| `src/app/[...missing].tsx`           | `notfound__splat_missing.yaml`      |

## testID Convention

All testIDs follow the `e2e-` prefix convention:

- `e2e-screen-{route}` — root `View` of each screen (e.g., `e2e-screen-tabs__gallery`).
- `e2e-action-{route}-{action}` — interactive elements (e.g., `e2e-action-tabs__gallery-open-map`).
- `e2e-text-{route}-{name}` — text content assertions (e.g., `e2e-text-editor__param_id-star-counts`).

## Flow Writing Guidelines

Each page flow should:

1. **Bootstrap**: `runFlow: ../common/bootstrap.yaml`
2. **Navigate**: `openLink: cobalt://{route}`
3. **Assert screen**: `assertVisible: { id: e2e-screen-{route} }`
4. **Assert seed data**: Verify key content from seed data is visible (filenames, target names, etc.).
5. **Assert controls**: Verify key UI elements exist before interacting.
6. **Interact & verify**: Tap buttons and assert the resulting UI changes.
7. **Back navigation**: Verify back navigation returns to the expected screen.
8. **Screenshots**: Use `takeScreenshot` for key screens (gallery, viewer, editor, map).

## CI

- The repository CI-equivalent command is `pnpm e2e:android:ci`.
- Any external CI/EAS runner should install an Android build for this app package first, then invoke the same command.
- JUnit artifacts are written under `.maestro/results/smoke` and `.maestro/results/full`.

## Troubleshooting

| Symptom                                                | Cause / Fix                                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm e2e:android:preflight` fails with `missing_tool` | Install the reported CLI (`maestro` or `adb`) and re-run.                                                                 |
| Preflight fails with `no_device`                       | Start an emulator or connect a device until `adb devices` shows a `device` entry.                                         |
| Preflight fails with `app_not_installed`               | Install an Android build created with the E2E contract (`EXPO_PUBLIC_E2E=1` / `e2e-test` profile) before running Maestro. |
| Preflight fails with `package_mismatch`                | Keep `app.json`, `android/app/build.gradle`, and `.maestro/**/*.yaml` on the same app ID.                                 |
| App is stuck before first screen                       | Verify `e2e-bootstrap-ready` appears.                                                                                     |
| Parity fails after route changes                       | Add or remove the corresponding flow file.                                                                                |
| Selectors are flaky                                    | Prioritize `testID`-based assertions and actions.                                                                         |
| Async operations time out                              | Use `extendedWaitUntil` with timeout (star detection, batch conversion).                                                  |
