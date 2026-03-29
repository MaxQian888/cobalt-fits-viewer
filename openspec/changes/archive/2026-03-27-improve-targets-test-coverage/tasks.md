## 1. Expand The Observation-Target Route Jest Harnesses

- [ ] 1.1 Refactor `src/app/(tabs)/__tests__/targets.test.tsx` into a fixture-driven route harness for router, hooks, stores, logger, and thin target child-component doubles.
- [ ] 1.2 Replace the trivial route-export tests in `src/app/target/__tests__/[id].test.tsx` and `src/app/target/__tests__/stats.test.tsx` with behavior-driven route tests for no-data, populated, and back-navigation paths.
- [ ] 1.3 Add route-level tests for the targets tab branches and orchestration actions, including search or filter state, landscape layout differences, add-target flow, scan summary, and at least one selection or batch-action path.
- [ ] 1.4 Add route-level tests for target detail behavior, including missing-target fallback, status or favorite actions, route-owned sheets, and gallery, viewer, or group navigation paths.

## 2. Add Only The Test Seams The Target Surface Needs

- [ ] 2.1 Add or refine stable `e2e-` selectors on `src/app/(tabs)/targets.tsx`, `src/app/target/[id].tsx`, `src/app/target/stats.tsx`, and immediate target interaction surfaces only where Jest or Maestro cannot target an action deterministically today.
- [ ] 2.2 Extend focused tests under `src/components/targets/` or `src/hooks/targets/` only when a real observation-target behavior cannot be proven reliably through the route harnesses alone.

## 3. Deepen Observation-Target Maestro Coverage

- [ ] 3.1 Expand `.maestro/flows/pages/tabs__targets.yaml` so the targets tab flow validates seeded list content and key target actions beyond opening and dismissing screens.
- [ ] 3.2 Expand `.maestro/flows/pages/target__param_id.yaml` and `.maestro/flows/pages/target__stats.yaml` so they verify deterministic detail and stats interactions using seeded data and stable selectors.
- [ ] 3.3 Update `.maestro/flows/journeys/target-workflow.yaml` so the journey is driven from the targets tab through detail and stats and verifies a stable end state after target interactions.
- [ ] 3.4 Run `pnpm e2e:parity` and fix any route-to-flow or selector issues introduced by the target E2E changes.

## 4. Add The Observation-Target Coverage Gate

- [ ] 4.1 Add a dedicated target-surface coverage verification path in `package.json` and, if needed, a small `scripts/` helper that scopes `src/app/(tabs)/targets.tsx`, `src/app/target/[id].tsx`, and `src/app/target/stats.tsx` reliably across local shells and CI.
- [ ] 4.2 Document how to run the observation-target coverage check and the 90 percent threshold in the most relevant testing documentation.

## 5. Verify The Change

- [ ] 5.1 Run the focused observation-target Jest suites and confirm the expanded route-level assertions pass.
- [ ] 5.2 Run the dedicated observation-target coverage verification path and confirm the scoped target routes meet or exceed 90 percent statements, branches, functions, and lines coverage.
- [ ] 5.3 Run broader validation for touched surfaces, including `pnpm test`, and note whether full Android Maestro execution was performed locally.
