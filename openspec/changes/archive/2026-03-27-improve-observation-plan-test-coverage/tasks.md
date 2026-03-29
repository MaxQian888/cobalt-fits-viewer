## 1. Coverage Scope And Test Harness

- [x] 1.1 Define the focused observation-plan coverage scope and add a repeatable coverage command or verification path for the scoped modules
- [x] 1.2 Extend shared test helpers, mocks, or selector hooks needed to drive observation-plan flows in Jest and Maestro without flaky setup

## 2. Unit And Integration Coverage

- [x] 2.1 Expand `src/components/sessions/__tests__/PlanObservationSheet.test.tsx` to cover validation failures, conflict confirmation, reminder feedback, edit-mode initialization/reset, and time or status interactions
- [x] 2.2 Expand `src/app/(tabs)/__tests__/sessions.test.tsx` to cover observation-plan entry points, maintenance filters, batch actions, summary or alert branches, and plan-to-session duplicate guardrails
- [x] 2.3 Add or update plan-support component tests where coverage reports show uncovered workflow logic (for example `PlanActionSheet`, `PlanCard`, or `PlanSelectionBar`)

## 3. Observation-Plan E2E Journey

- [x] 3.1 Add deterministic observation-plan seed data or bootstrap helpers needed for edit and maintenance scenarios
- [x] 3.2 Add stable `e2e-` selectors for observation-plan controls only where existing selectors are not reliable enough for automation
- [x] 3.3 Create or extend Maestro flows so the observation-plan journey covers plan creation, visible persistence, and at least one edit or maintenance interaction from the Sessions tab

## 4. Verification

- [x] 4.1 Run the focused observation-plan coverage verification and confirm the scoped modules meet or exceed 90 percent statements, branches, functions, and lines coverage
- [ ] 4.2 Run the affected Jest tests plus `pnpm e2e:parity` and the relevant Maestro Android flow coverage for the observation-plan journey
- [x] 4.3 Run `openspec validate improve-observation-plan-test-coverage --type change`
