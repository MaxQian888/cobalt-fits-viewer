## Context

The observation-plan workflow is split across two main modules today:

- `src/app/(tabs)/sessions.tsx` owns the plan list, maintenance filters, batch actions, and
  plan-to-session conversion entry points.
- `src/components/sessions/PlanObservationSheet.tsx` owns plan creation and editing, including
  validation, reminder options, time adjustments, and conflict feedback.

The repo already has meaningful Jest coverage in
`src/app/(tabs)/__tests__/sessions.test.tsx` and
`src/components/sessions/__tests__/PlanObservationSheet.test.tsx`, but those tests only cover part
of the current behavior surface. The existing Maestro coverage for sessions only proves that the
plan sheet opens and closes, and the E2E seed currently does not provide observation plans to edit
or maintain. There is also no focused coverage gate for observation-plan-owned modules, so
regressions can slip through even when the global test suite stays green.

## Goals / Non-Goals

**Goals:**

- Raise confidence in the observation-plan workflow with focused Jest coverage for the editor and
  sessions-page plan interactions.
- Add a deterministic Maestro journey that validates real observation-plan behavior beyond simple
  sheet dismissal.
- Make the 90% coverage target repeatable and reviewable for the modules that directly own the
  observation-plan workflow.

**Non-Goals:**

- Redesigning the Sessions or plan-editor UI.
- Introducing a repo-wide 90% coverage threshold.
- Replacing Jest, Testing Library, or Maestro with different tooling.
- Adding new end-user observation-plan features beyond small testability hooks.

## Decisions

### 1. Use a focused coverage scope instead of a repo-wide threshold

- Decision: implement a dedicated observation-plan coverage check that targets the page-owner and
  editor-owner modules, plus any directly-owned plan support components that need extra tests to
  reach the workflow goal.
- Rationale: the user asked for observation-plan page coverage, and the repo already collects global
  coverage for all `src/**/*`. A focused threshold makes the result actionable and avoids turning
  this change into a whole-repo coverage program.
- Alternative considered: adding a new global threshold. Rejected because unrelated low-coverage
  modules would block the change without improving observation-plan confidence.

### 2. Extend the existing page-level tests instead of refactoring the page first

- Decision: keep `sessions.tsx` and `PlanObservationSheet.tsx` as the implementation under test, and
  expand the existing mocked test harnesses around them.
- Rationale: the current tests already provide seams for `useCalendar`, `useSessions`, alerts, and
  sheet composition. Reusing that structure is lower risk than introducing a large extraction purely
  for testability.
- Alternative considered: extracting new hooks/components before adding tests. Rejected because it
  increases scope and can mix refactoring risk into a regression-protection change.

### 3. Add deterministic E2E state for observation plans

- Decision: extend the E2E bootstrap seed with at least one recognizable observation plan, while
  still allowing the Maestro flow to create an additional plan when it needs to prove save/edit
  behavior.
- Rationale: seeded plan data makes edit, selection, and maintenance scenarios reliable without
  depending on prior test runs. Creating a new plan inside the flow still validates the editor end
  to end.
- Alternative considered: building all plan state interactively inside the Maestro flow. Rejected
  because it makes edit and batch-maintenance branches slower and more brittle.

### 4. Add stable automation hooks only at workflow boundaries

- Decision: add `e2e-` prefixed test IDs or equivalent stable selectors only for actions and fields
  that are currently hard to drive reliably in Testing Library or Maestro, especially inside
  `PlanObservationSheet.tsx`.
- Rationale: the sessions page already exposes several `e2e-action-*` selectors. Extending that
  pattern keeps automation robust across locale changes without over-instrumenting every view node.
- Alternative considered: using visible text only. Rejected because plan flows include localized
  strings, repeated chip labels, and bottom-sheet controls that are likely to make selectors brittle.

### 5. Treat the 90% goal as a verification contract, not a one-time measurement

- Decision: add a dedicated coverage command or documented verification sequence that reports and
  fails on sub-90% statements, branches, functions, and lines for the scoped modules.
- Rationale: the request is to ensure coverage stays above 90%, which requires a repeatable check
  during implementation and future maintenance, not just an ad hoc local report.
- Alternative considered: documenting the target in `tasks.md` without tooling support. Rejected
  because it would be too easy for the target to drift after this change lands.

## Risks / Trade-offs

- [Risk] Focused coverage can look better than the real workflow if the module scope is too narrow
  -> Mitigation: include the page-owner modules and any directly-owned plan support components needed
  to execute the workflow, and document that scope in the coverage command or test docs.
- [Risk] Additional E2E seeds may affect existing Maestro flows -> Mitigation: use unique,
  observation-plan-specific IDs and titles, and keep bootstrap reset behavior deterministic.
- [Risk] Added test selectors can clutter production files -> Mitigation: keep them minimal, stable,
  and limited to workflow-critical controls.
- [Risk] Maestro plan flows can become flaky because of bottom sheets and repeated controls ->
  Mitigation: prefer explicit selectors, deterministic seed content, and a single clear observation
  plan journey rather than overloading the existing generic sessions page flow.

## Migration Plan

- No runtime migration is required for production data.
- If E2E seed data is extended, update the shared bootstrap path so every Maestro run starts from
  the same observation-plan baseline.
- If a new focused coverage command is added, wire it into the existing verification routine and
  keep it scoped to the observation-plan modules defined by this change.

## Open Questions

- None at the spec stage; this change can proceed with the focused coverage scope centered on
  `sessions.tsx`, `PlanObservationSheet.tsx`, and any plan-owned support components that coverage
  reports identify as part of the workflow.
