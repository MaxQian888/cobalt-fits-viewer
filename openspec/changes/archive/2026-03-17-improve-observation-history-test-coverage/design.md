## Context

The observation-history experience for targets is rendered by
`src/components/targets/ObservationTimeline.tsx` and consumed in
`src/app/target/[id].tsx`. Current tests do not directly protect this surface:

- `ObservationTimeline` has no dedicated unit suite.
- `src/app/target/__tests__/[id].test.tsx` mocks `ObservationTimeline`, so timeline grouping and
  aggregation branches are not exercised.
- `.maestro/flows/pages/target__param_id.yaml` validates target-detail smoke behavior, but not
  observation-history usage paths.

This change is cross-cutting because it spans component-level unit coverage, route-level test
harness updates, Maestro page/journey flows, and a dedicated scoped coverage gate.

Constraints:

- Keep production behavior unchanged except minimal test seams (for example `e2e-` selectors).
- Reuse existing Jest + React Native Testing Library + Maestro patterns in the repository.
- Keep the 90% target scoped to observation-history-owned modules rather than repo-wide coverage.

## Goals / Non-Goals

**Goals:**

- Add deterministic unit coverage for `ObservationTimeline` branch families (empty input,
  day/week/month grouping, unknown date handling, exposure/filter aggregation, sort order).
- Ensure target-detail route tests validate observation-history rendering with realistic data wiring
  instead of full mocking-only coverage.
- Expand Maestro flows so seeded target detail verifies observation-history visibility and key user
  workflow checkpoints.
- Provide a repeatable command/script that enforces >=90% statements/branches/functions/lines for
  scoped observation-history modules.

**Non-Goals:**

- Redesign target detail UI or change observation-history product behavior.
- Raise repository-wide coverage thresholds.
- Replace Jest or Maestro infrastructure.
- Introduce non-deterministic E2E dependencies on manual device state.

## Decisions

1. Cover observation-history logic primarily at the component level, then verify route wiring
   separately.

Rationale:

- `ObservationTimeline` owns grouping and aggregation branches; direct unit tests provide clear,
  stable signal.
- Route tests should assert integration and user-facing wiring without duplicating all timeline
  internals.

Alternatives considered:

- Rely only on route tests for timeline logic.
  - Rejected because route harnesses become brittle and less diagnostic for grouping/aggregation
    defects.
- Rely only on component tests.
  - Rejected because route-level wiring and seeded user flows would remain weakly protected.

2. Use deterministic fixture matrices to target branch families instead of exhaustive permutations.

Rationale:

- Observation-history behavior can be represented by a compact matrix: grouping mode, invalid date,
  missing filter/exposure, and descending period ordering.
- This reaches coverage goals while keeping tests maintainable.

Alternatives considered:

- One giant integration test for all combinations.
  - Rejected due to poor failure localization.
- Snapshot-heavy tests.
  - Rejected because snapshots do not reliably prove workflow behavior.

3. Deepen Maestro target page and journey flows using stable selectors and seeded data.

Rationale:

- The repo already has seeded target data and page/journey split flows.
- Observation-history checks should assert visible timeline-related content and post-interaction
  stability in the existing target workflow path.

Alternatives considered:

- Add a separate, standalone observation-history journey only.
  - Rejected because it duplicates current target workflow routing and increases maintenance cost.
- Keep Maestro at smoke-check level.
  - Rejected because it does not protect usage flow regressions requested by this change.

4. Add a scoped observation-history coverage gate as a dedicated script/command.

Rationale:

- Repo-wide coverage does not guarantee local protection for observation-history modules.
- Dynamic route paths and cross-shell behavior are safer with one repo-owned command/wrapper.

Scoped coverage surface:

- `src/components/targets/ObservationTimeline.tsx`
- `src/app/target/[id].tsx` (only observation-history-related route behavior under this change)

Alternatives considered:

- Use only `pnpm test:coverage`.
  - Rejected because it cannot enforce scoped threshold ownership for this feature surface.

## Risks / Trade-offs

- [Route harness drifts from real behavior] -> Keep child doubles thin and preserve assertions on
  real route callbacks/data paths.
- [Maestro flakes due to selector instability] -> Add minimal stable `e2e-` selectors and rely on
  seeded content instead of timing-sensitive text.
- [Scoped coverage path misses intended files] -> Enforce explicit `collectCoverageFrom` patterns
  and validate coverage output includes named observation-history files.
- [Scope creep into unrelated target features] -> Restrict changes to observation-history coverage
  and required deterministic test seams only.

## Migration Plan

- No user-data migration is required.
- Implement in this sequence: add component-level timeline tests, refine route-level target detail
  tests for observation-history wiring, expand target Maestro page/journey checks, then add and run
  scoped coverage gate plus parity verification.
- Rollback is a straightforward revert of tests, flow updates, and scoped coverage command/scripts.

## Open Questions

- Whether the scoped coverage gate should include additional target detail helper modules if
  coverage reports show observation-history logic is materially delegated there.
