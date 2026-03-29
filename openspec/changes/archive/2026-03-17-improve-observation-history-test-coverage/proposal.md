## Why

The observation-history experience on target detail currently depends on light coverage: the
timeline component has no dedicated unit suite, and the existing target Maestro flow does not
verify observation-history interactions beyond general screen smoke checks.

## What Changes

- Add focused unit coverage for the observation-history surface on the target detail route, centered
  on `ObservationTimeline` grouping, aggregation, and empty/unknown-state behavior.
- Expand route-level target detail tests so observation-history rendering and key interactions are
  validated with real data paths instead of only mocked smoke behavior.
- Deepen Maestro target flows to verify observation-history usage paths from seeded data, including
  timeline visibility and post-interaction stability.
- Add a repeatable scoped coverage verification path that enforces at least 90% statements,
  branches, functions, and lines for the observation-history-owned modules.

## Capabilities

### New Capabilities

- `observation-history-test-coverage`: Define deterministic unit and E2E coverage expectations plus
  a 90% threshold gate for the observation-history workflow on target detail.

### Modified Capabilities

<!-- None -->

## Impact

- Route and unit tests: `src/app/target/__tests__/[id].test.tsx`,
  `src/components/targets/__tests__/ObservationTimeline.test.tsx`, and any immediate target-detail
  route harness updates needed to validate observation-history behavior.
- Observation-history UI and seams: `src/components/targets/ObservationTimeline.tsx`,
  `src/app/target/[id].tsx`, and minimal `e2e-` selectors if required for deterministic flows.
- E2E coverage: `.maestro/flows/pages/target__param_id.yaml`,
  `.maestro/flows/journeys/target-workflow.yaml`, and parity mappings if route-flow alignment needs
  updates.
- Verification workflow: `package.json`, dedicated `scripts/*` coverage helper(s), and related
  testing docs for the scoped 90% observation-history gate.
