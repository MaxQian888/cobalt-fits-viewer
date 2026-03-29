## 1. ObservationTimeline Unit Coverage

- [x] 1.1 Add `src/components/targets/__tests__/ObservationTimeline.test.tsx` with fixture-driven
      coverage for empty input, day/week/month grouping, unknown date handling, aggregation, and
      descending order.
- [x] 1.2 Add or refine deterministic test seams in `src/components/targets/ObservationTimeline.tsx`
      only where needed to make observation-history assertions stable without changing user-visible
      behavior.

## 2. Target Detail Observation-History Route Coverage

- [x] 2.1 Expand `src/app/target/__tests__/[id].test.tsx` so observation-history rendering is
      validated from route-owned data paths (not only mocked smoke behavior).
- [x] 2.2 Ensure target-detail route tests cover observation-history stability after key actions
      (for example favorite/pin toggles, sheet open-close, and return-from-flow branches).

## 3. Observation-History E2E Flow Expansion

- [x] 3.1 Update `.maestro/flows/pages/target__param_id.yaml` to assert observation-history
      visibility and at least one deterministic observation-history usage step.
- [x] 3.2 Update `.maestro/flows/journeys/target-workflow.yaml` so list-to-detail workflow steps
      include observation-history stability checks.
- [x] 3.3 Run `pnpm e2e:parity` and resolve any route-to-flow mapping or selector drift caused by
      observation-history flow updates.

## 4. Scoped Coverage Gate For Observation-History

- [x] 4.1 Add a dedicated scoped coverage command/script in `package.json` and, if needed,
      `scripts/*` to enforce >=90% statements/branches/functions/lines for the
      observation-history-owned modules.
- [x] 4.2 Document the observation-history coverage command and threshold in the relevant testing
      docs.

## 5. Verification

- [x] 5.1 Run affected unit suites for `ObservationTimeline` and target-detail route tests and
      confirm behavior assertions pass.
- [x] 5.2 Run the dedicated observation-history scoped coverage verification and confirm all metrics
      stay at or above 90%.
- [x] 5.3 Run broader touched-surface validation (`pnpm test` and target-related Maestro run where
      available) and record any remaining environment/tooling blockers explicitly.

Verification notes:

- `pnpm test` failed on pre-existing unrelated settings suites (`SettingsHubScreen.test.tsx`,
  `settings/storage.test.tsx`); observation-history suites remained green.
- `maestro` CLI is not installed in this environment (`The term 'maestro' is not recognized`),
  so local target-flow Maestro execution is blocked.
