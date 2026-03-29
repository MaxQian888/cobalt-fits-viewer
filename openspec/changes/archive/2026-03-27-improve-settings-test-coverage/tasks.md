## 1. Coverage Scope And Test Harness

- [ ] 1.1 Define the bounded settings coverage surface and add a dedicated verification command or helper script that enforces 90% statements, branches, functions, and lines for the included settings files.
- [ ] 1.2 Add or extend shared settings test utilities for router, i18n, safe-area, responsive layout, haptics, picker state, and store mocks so route tests stop duplicating setup.
- [ ] 1.3 Normalize existing settings tests to use the shared harness where it reduces duplication without hiding screen behavior.

## 2. Route-Level Settings Tests

- [ ] 2.1 Replace `src/app/(tabs)/__tests__/settings.test.tsx` with a render-based test that validates the tab route exposes the settings hub behavior instead of only exporting a component.
- [ ] 2.2 Rewrite placeholder route tests in `src/app/settings/__tests__/index.test.tsx`, `viewer.test.tsx`, `gallery.test.tsx`, `observation.test.tsx`, `appearance.test.tsx`, and `about.test.tsx` so each renders the real screen and asserts at least one route-specific interaction or branch.
- [ ] 2.3 Add missing direct route coverage for `src/app/settings/licenses.tsx` and strengthen `src/app/settings/__tests__/processing.test.tsx` so it verifies composed sections and route-level screen behavior.
- [ ] 2.4 Review `_layout.test.tsx`, `storage.test.tsx`, and `appearance.livePreview.test.tsx` against the new coverage target and fill any remaining route-level gaps that still leave meaningful settings logic uncovered.

## 3. Settings Component And Subsection Coverage

- [ ] 3.1 Expand shared settings component tests under `src/components/settings/__tests__/` to cover any remaining branches in the hub, category cards, headers, and sections that contribute to the settings experience.
- [ ] 3.2 Add or deepen direct tests for `src/components/settings/processing/ProcessingStackingSection.tsx`, `ProcessingFrameClassSection.tsx`, `StackingDetectionRows.tsx`, and any other low-coverage processing components identified by the scoped coverage report.
- [ ] 3.3 Align existing processing section tests so each section covers its primary controls, branch states, and picker/store interactions instead of relying on shallow render assertions.

## 4. Settings Maestro Coverage

- [ ] 4.1 Update `.maestro/flows/pages/settings__index.yaml` to verify search filtering and the no-results path before navigating into a matching category.
- [ ] 4.2 Update `.maestro/flows/pages/tabs__settings.yaml` to validate the settings tab entry path, category visibility, and representative navigation from the tab surface.
- [ ] 4.3 Expand `.maestro/flows/journeys/settings-navigation.yaml` and add shared settings subflows as needed so every major settings category and nested licenses/about path is exercised with stable assertions.
- [ ] 4.4 Run `pnpm e2e:parity` and reconcile any route-to-flow mismatches introduced by the stronger settings coverage.

## 5. Verification

- [ ] 5.1 Run the dedicated settings coverage verification and iterate until the bounded settings surface reports at least 90% statements, branches, functions, and lines.
- [ ] 5.2 Run the relevant Jest settings test suites to confirm the new route and component assertions pass reliably.
- [ ] 5.3 Run the updated Maestro settings flows, or the full `pnpm e2e:android` suite when an Android emulator/device is available, and capture any deterministic failures for follow-up.
