## 1. Baseline Target-Management Test Gap Mapping

- [x] 1.1 Audit current target-management route tests (`targets.tsx`, `target/[id].tsx`, `target/stats.tsx`) and map missing workflow branches against the new spec requirements.
- [x] 1.2 Audit current target-management Maestro page and journey flows and identify missing deterministic usage steps for list, detail, and stats continuity.

## 2. Complete Route-Level Unit Workflow Coverage

- [x] 2.1 Extend `src/app/(tabs)/__tests__/targets.test.tsx` to cover remaining list-route workflow branches, including search/filter orchestration and selection/batch action continuity.
- [x] 2.2 Extend `src/app/target/__tests__/[id].test.tsx` and `src/app/target/__tests__/stats.test.tsx` to cover missing guard, populated-state, and route-transition outcomes required by the new spec.
- [x] 2.3 Add or refine minimal deterministic seams/selectors in target routes only where tests cannot reliably assert behavior without brittle selectors.

## 3. Complete Target-Management E2E Workflow Coverage

- [x] 3.1 Expand `.maestro/flows/pages/tabs__targets.yaml` with deterministic target-list actions that validate workflow continuity beyond route entry.
- [x] 3.2 Expand `.maestro/flows/pages/target__param_id.yaml` and `.maestro/flows/pages/target__stats.yaml` with stable detail and stats interactions using seeded data.
- [x] 3.3 Expand `.maestro/flows/journeys/target-workflow.yaml` to validate list-to-detail-to-stats usage continuity and stable return state.
- [x] 3.4 Run `pnpm e2e:parity` and resolve any target route-flow mapping mismatches.

## 4. Enforce 90%+ Coverage Contract For Scoped Target Routes

- [x] 4.1 Update `scripts/check-targets-coverage.mjs` and/or command wiring only if needed so the scoped target route files remain explicit and threshold-enforced at 90% for statements/branches/functions/lines.
- [x] 4.2 Ensure `package.json` test commands and testing docs continue to expose a clear, repeatable target-management coverage verification path.

## 5. Verify And Close

- [x] 5.1 Run `pnpm test:targets` and confirm all target-management route suites pass.
- [x] 5.2 Run `pnpm test:targets:coverage` and confirm all scoped route metrics are >= 90%.
- [ ] 5.3 Run `pnpm e2e:parity` and targeted target Maestro flows, then capture any remaining runtime-only blockers with concrete evidence.

Blocked note (2026-03-17): `maestro` is installed (`2.3.0`) and emulator `emulator-5554` is connected, but target flows fail with `Unable to launch app com.maxqian888sorganization.cobaltfitsviewer` because the app is not installed. Attempting local install via `EXPO_PUBLIC_E2E=1 pnpm android` / `./gradlew.bat app:installDebug` is currently blocked by Android build toolchain issues (`JvmVendorSpec IBM_SEMERU` under Gradle 9, and wrapper download timeouts when switching to Gradle 8.10.2).
