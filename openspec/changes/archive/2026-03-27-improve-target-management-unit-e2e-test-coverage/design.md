## Context

The repository already includes substantial target-route unit coverage and a scoped 90% gate
(`pnpm test:targets:coverage`) for `src/app/(tabs)/targets.tsx`, `src/app/target/[id].tsx`, and
`src/app/target/stats.tsx`. However, target management remains a workflow-heavy surface: users
search and filter targets, perform batch actions, jump between list/detail/stats, and rely on
stable route behavior after chained actions.

Current Maestro coverage for targets focuses on smoke-level route entry and basic navigation. The
next step is to convert this into explicit workflow-level contracts while preserving deterministic
selectors and seeded data assumptions.

Constraints:

- Reuse existing test stack (Jest + React Native Testing Library + Maestro) and seeded E2E setup.
- Keep production code changes minimal and limited to deterministic test seams/selectors.
- Preserve the existing scoped 90% gate and avoid widening to unrelated repository surfaces.

## Goals / Non-Goals

**Goals:**

- Ensure target-management route tests represent full user-visible workflows, including cross-route
  continuity and action-result assertions.
- Expand target Maestro flows from smoke checks to stable workflow checks that validate key list,
  detail, and stats loops.
- Keep target-management coverage enforceable at 90%+ across statements, branches, functions, and
  lines for scoped route files.
- Make verification repeatable through clear command contracts (`test:targets`,
  `test:targets:coverage`, `e2e:parity`, and related Maestro flows).

**Non-Goals:**

- Raising repository-wide coverage targets.
- Redesigning target-management UX, store schema, or business logic unrelated to testability.
- Introducing a new E2E framework beyond current Maestro infrastructure.

## Decisions

1. Treat route-level unit tests as the primary behavior contract for target management.

Rationale:

- Route files own orchestration and user-facing branching; they are the most direct place to
  detect regressions in workflow logic.
- Existing route test suites already provide a strong base and can be extended without duplicating
  deeply-covered leaf components.

Alternatives considered:

- Shift most assertions to component-only suites.
  - Rejected: this misses route orchestration regressions and cross-route behavior.
- Depend mostly on Maestro for behavior validation.
  - Rejected: slower feedback and weaker branch-level precision for local development.

2. Expand Maestro into deterministic workflow validation, not broad end-to-end randomness.

Rationale:

- The target workflow depends on seeded data and stable IDs; deterministic flows reduce flakiness
  and make failures diagnosable.
- Page flows remain route-focused, while journey flows validate cross-route continuity.

Alternatives considered:

- Keep Maestro as smoke-only and rely on unit tests for everything else.
  - Rejected: does not protect route wiring across real navigation boundaries.
- Add broad exploratory Maestro scripts.
  - Rejected: high flake risk and unclear CI signal quality.

3. Keep the scoped 90% coverage gate as a hard requirement and align it with workflow assertions.

Rationale:

- A scoped gate prevents dilution by unrelated files and keeps ownership clear.
- Coverage alone is insufficient, so tasks pair metric enforcement with behavior assertions for
  high-value user flows.

Alternatives considered:

- Replace scoped gate with repo-global threshold checks.
  - Rejected: global checks can hide target workflow regressions.
- Remove quantitative thresholds and rely on checklist reviews.
  - Rejected: not enforceable in CI.

## Risks / Trade-offs

- [Risk] Workflow assertions become brittle due to selector drift.
  - Mitigation: add only stable `e2e-` selectors where text or icon targets are unstable.
- [Risk] Coverage remains high while critical flow branches are still under-tested.
  - Mitigation: explicitly map test cases to route workflows and action-result outcomes.
- [Risk] Maestro runtime increases and introduces flaky steps.
  - Mitigation: keep flows deterministic, reuse seeded data, and limit assertions to stable states.

## Migration Plan

1. Inventory existing route tests and Maestro flows for target management and identify missing
   user-flow branches.
2. Extend route tests first for deterministic branch and interaction coverage.
3. Add minimal selectors/seams only where E2E stability requires them.
4. Deepen target Maestro page flows and target journey flow for workflow continuity.
5. Re-run scoped coverage + parity checks and update docs/commands if verification contracts change.

Rollback strategy:

- Revert new or modified tests/selectors in this change if instability or false negatives appear.
- Keep existing baseline commands and flows intact as fallback behavior.

## Open Questions

- Should full Android Maestro execution be a hard pre-merge requirement for target-management test
  updates, or remain a best-effort local step with CI parity checks as the minimum?
- Do we need an explicit traceability table mapping each required workflow scenario to
  unit-vs-E2E ownership to prevent future overlap or gaps?
