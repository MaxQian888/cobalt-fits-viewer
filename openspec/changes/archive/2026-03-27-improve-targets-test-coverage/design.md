## Context

The observation-target surface spans three route files that coordinate a large amount of
branch-heavy UI state: `src/app/(tabs)/targets.tsx`, `src/app/target/[id].tsx`, and
`src/app/target/stats.tsx`. The current route-level Jest coverage is shallow. The targets tab test
only exercises the add-target sheet, scan summary, and a responsive-layout flag, while the detail
and stats routes still only assert that the module exports a component. The Maestro page flows and
journey do reach the target surface, but they currently act as smoke checks and do not prove many
of the seeded workflows that users rely on.

Constraints for this change:

- Follow the existing Expo Router, Jest, React Native Testing Library, and Maestro patterns already
  used in the repo.
- Keep production code changes limited to safe test seams, such as stable `e2e-` selectors or
  deterministic interaction surfaces.
- Preserve existing component and hook tests under `src/components/targets/` and
  `src/hooks/targets/` instead of duplicating leaf behavior at the route level.
- Make the 90 percent target measurable with a scoped command that is reliable in PowerShell and CI.

## Goals / Non-Goals

**Goals:**

- Raise confidence in the observation-target route surface with deterministic route-level Jest
  coverage for the main list, detail, and stats workflows.
- Expand Maestro coverage so the target page flows and journey validate seeded user interactions,
  not only screen entry and back navigation.
- Keep the 90 percent bar explicit by adding a dedicated coverage verification path for the scoped
  observation-target routes.
- Limit production code churn to selectors and seams required for reliable test automation.

**Non-Goals:**

- Re-test every existing target component or target utility that already has focused coverage.
- Raise repository-wide coverage to 90 percent.
- Redesign the target-management UX, data model, or store APIs beyond what is needed for stable
  automated tests.
- Add new E2E infrastructure beyond the existing Maestro flows, seeded E2E mode, and parity checks.

## Decisions

1. Use route-specific Jest harnesses with mutable fixtures and thin child doubles.

Rationale:

- Each target route is primarily orchestration code that wires hooks, store state, navigation, and
  sheet visibility. The most valuable tests verify which branch the route renders and which
  callbacks fire, not the implementation details of leaf components.
- Thin doubles for components such as `TargetListHeader`, `TargetBatchActionBar`,
  `StatisticsDashboard`, `ThumbnailGrid`, and the target sheets allow the tests to drive route
  callbacks directly without re-testing child-component internals that already have their own suites.

Alternatives considered:

- Render the full target tree.
  - Rejected because it is slower, noisier, and more brittle around BottomSheet, Dialog, and
    child-component implementation details.
- Add only more component tests below the route.
  - Rejected because route-only branches and navigation wiring would remain under-covered.

2. Cover branch families instead of every state permutation.

Rationale:

- The target routes expose many combinations of filters, sheets, and action states, but the real
  coverage gaps cluster into a small number of branch families that map cleanly to user workflows.
- A compact matrix can reach the requested threshold without turning the tests into an
  unmaintainable permutation table.

Branch families to target:

- Targets tab: empty or filtered list behavior, landscape split layout, add-target flow, scan
  summary, selection mode, batch actions, stats navigation, and search or filter wiring
- Target detail: missing-target fallback, populated metadata sections, status and favorite actions,
  route-owned sheets, gallery or viewer navigation, and empty-versus-populated image states
- Target stats: dashboard render path and back navigation to the targets tab

Alternatives considered:

- One end-to-end unit test that walks every route interaction.
  - Rejected because failures would be hard to diagnose and maintain.
- One hyper-specific test per branch line.
  - Rejected because it would overfit to implementation details.

3. Add stable `e2e-` selectors only where Maestro cannot rely on seeded text alone.

Rationale:

- The repo already uses `e2e-` selectors for route roots and critical actions, and the target
  surface already exposes several of them.
- Seeded content such as `M42` is appropriate for some assertions, but icon-only buttons, selection
  controls, and sheet entry points are safer with explicit selectors.

Alternatives considered:

- Use text-only Maestro selectors for every target interaction.
  - Rejected because localization and icon-only controls make that approach fragile.
- Add selectors broadly to every target leaf node.
  - Rejected because it creates unnecessary production churn.

4. Enforce the 90 percent bar with a target-surface coverage command or small wrapper script.

Rationale:

- Whole-repo coverage can hide route-level gaps, and ad hoc Jest coverage invocations for dynamic
  route paths such as `src/app/target/[id].tsx` are awkward to run consistently in PowerShell.
- The repo needs one owned verification path that local development and CI can share.

Scoped coverage surface:

- `src/app/(tabs)/targets.tsx`
- `src/app/target/[id].tsx`
- `src/app/target/stats.tsx`

Alternatives considered:

- Rely only on `pnpm test:coverage`.
  - Rejected because it does not enforce a target-surface threshold.
- Leave coverage validation manual.
  - Rejected because it is not repeatable or enforceable.

5. Keep deeper cross-route validation in `target-workflow.yaml`, while page flows stay route-focused.

Rationale:

- The page flows should remain lightweight route-level checks that validate the screen shell,
  deterministic actions, and seeded content for each target route.
- The journey flow is the right place to prove the list-to-detail-to-stats workflow and confirm that
  target interactions still behave coherently across route boundaries.

Alternatives considered:

- Push all interactions into the page flows.
  - Rejected because it would make single-route flows too broad and redundant.
- Keep the current journey as a smoke test only.
  - Rejected because it would not protect the target workflow the change is meant to strengthen.

## Risks / Trade-offs

- [Route harnesses drift from real child behavior] -> Keep mocks thin and props-oriented, and rely
  on existing child-component tests for leaf behavior.
- [Coverage looks high but misses real regressions] -> Prefer behavior assertions for route branches
  and guard paths instead of snapshots or trivial line execution.
- [Maestro target flows become flaky] -> Favor seeded data, explicit `e2e-` selectors, and a small
  set of deterministic route interactions.
- [Coverage gate behaves differently across shells] -> Use one repo-owned script or package entry so
  local and CI runs share the same invocation path.
- [Scope creeps into target feature work] -> Restrict production changes to non-invasive selectors
  and seams unless writing the tests uncovers a real bug.

## Migration Plan

- No user data migration or staged rollout is required.
- Implement in this order: expand the route-level Jest harnesses, add only the selectors or seams
  the tests require, deepen the Maestro page flows and target journey, add the scoped coverage
  verification path, and then validate with targeted Jest coverage plus `pnpm e2e:parity`.
- Rollback is a straightforward revert of the test additions and any supporting selectors or
  coverage scripts.

## Open Questions

- The remaining implementation choice is whether the target coverage gate should live entirely as a
  `package.json` script or use a small `scripts/` helper to keep the scoped file list readable and
  cross-platform.
