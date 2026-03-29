## Why

The observation-target surface is still protected by shallow automated coverage. `src/app/(tabs)/targets.tsx` only has a small route-level Jest suite around add and scan entry points, while `src/app/target/[id].tsx` and `src/app/target/stats.tsx` currently only prove that a screen component exports. The existing Maestro flows are also mostly smoke checks, so regressions in search, filters, batch actions, detail sheets, and target navigation can still slip through.

## What Changes

- Expand route-level Jest coverage for the observation-target surface, including the targets tab list, target detail route, and target statistics route.
- Cover the main user-visible branches and orchestration paths: search and filter state, selection and batch actions, add and scan flows, no-data and populated detail states, status and favorite controls, and stats navigation.
- Add or refine deterministic test seams where needed, such as stable `e2e-` selectors and thin route-harness doubles that do not change production behavior.
- Deepen Maestro coverage for target workflows so seeded E2E runs verify list, detail, and stats interactions from the real UI instead of only smoke-checking screen entry.
- Add a repeatable coverage verification path that proves the scoped observation-target routes stay at or above 90 percent statements, branches, functions, and lines.

## Capabilities

### New Capabilities

- `targets-test-coverage`: Define the required automated unit, E2E, and coverage-threshold verification for the observation-target route surface.

### Modified Capabilities

<!-- None -->

## Impact

- Route screens and route tests: `src/app/(tabs)/targets.tsx`, `src/app/(tabs)/__tests__/targets.test.tsx`, `src/app/target/[id].tsx`, `src/app/target/__tests__/[id].test.tsx`, `src/app/target/stats.tsx`, `src/app/target/__tests__/stats.test.tsx`
- Immediate target surfaces if stable selectors or direct unit coverage are needed: `src/components/targets/TargetListHeader.tsx`, `src/components/targets/TargetBatchActionBar.tsx`, `src/components/targets/TargetCard.tsx`, `src/components/targets/EditTargetSheet.tsx`, `src/components/targets/TargetGroupAssignmentSheet.tsx`
- Target-focused Maestro coverage: `.maestro/flows/pages/tabs__targets.yaml`, `.maestro/flows/pages/target__param_id.yaml`, `.maestro/flows/pages/target__stats.yaml`, `.maestro/flows/journeys/target-workflow.yaml`
- Coverage verification and docs: `package.json`, `docs/testing/e2e-maestro.md`, `scripts/*`
- Seed data only if the existing E2E target scenario is insufficient: `src/e2e/seed/fullScenario.ts`
