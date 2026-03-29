# Album Gallery Hardening Design

## Summary

Harden the album-related gallery experience by fixing existing defects in the album scope and raising album-scope Jest coverage to at least 90% without changing the information architecture or introducing new user-facing features.

## Problem

The repository already has substantial gallery and album test coverage, but the album scope is still at risk in two places:

- Route logic in `src/app/(tabs)/gallery.tsx` and `src/app/album/[id].tsx` has many guarded branches and modal flows that are easy to regress.
- Several `src/components/gallery/**` components participate in album workflows, but only the most common render paths are covered today.

The requested work is explicitly limited to improving the existing album pages, correcting current behavior where needed, and ensuring album-scope coverage exceeds 90%.

## Goals

- Keep album-related route and component behavior correct.
- Raise album-scope statements, branches, functions, and lines coverage to 90% or higher.
- Prefer fixing missing or weak tests over refactoring production code.
- Limit production edits to verified defects found during targeted test and coverage runs.

## Non-Goals

- No redesign of the gallery or album information architecture.
- No broad visual refresh.
- No permanent global Jest threshold changes.
- No unrelated refactors in non-album areas.

## Scope

### In Scope

- `src/app/(tabs)/gallery.tsx`
- `src/app/album/[id].tsx`
- `src/components/gallery/**` components that directly affect album behaviors
- Existing gallery and album Jest tests
- Narrow helper scripts or temporary command additions needed to verify album-scope coverage

### Out of Scope

- Non-gallery routes except where they are directly used by album flows
- Broad store, hook, or infrastructure rewrites
- CI policy changes outside what is required to run local verification

## Approach

### 1. Establish the real failure surface

Run targeted gallery and album tests first, then run a coverage pass focused on the album scope. Use the results to separate:

- real production bugs
- missing branch coverage
- test harness gaps

This prevents speculative edits and keeps the work aligned with the user's request for minimal corrections.

### 2. Fix only proven album-scope defects

If a targeted run shows production behavior is wrong, apply the smallest valid repair in the affected album route or gallery component. Do not refactor simply to make tests easier.

Typical acceptable fixes:

- incorrect guarded behavior in selection mode
- wrong close or cancel handling for album sheets or prompts
- incorrect routing from album-related actions
- album-specific empty-state or disabled-state regressions

### 3. Fill route-level coverage first

Prioritize route tests for the two highest-risk screens:

- `src/app/(tabs)/gallery.tsx`
- `src/app/album/[id].tsx`

Route tests should isolate child complexity with mocks so assertions stay focused on route logic:

- tab switching
- branch selection
- guarded action handling
- album modal and sheet orchestration
- selection reconciliation
- compare, delete, rename, notes, export, and merge flows

### 4. Add component tests only where coverage still misses

After route coverage improves, inspect remaining album-scope coverage holes. Add or extend component tests only for components still leaving the scope under 90%.

Priority order:

- album action and orchestration components
- album summary or empty-state components
- selection and toolbar components that affect album actions
- thumbnail/loading components when they gate album-related branches

### 5. Re-verify with a narrow-to-broad command chain

Use a verification sequence that proves both correctness and regression safety:

1. targeted album/gallery tests
2. album-scope coverage run
3. re-run the same failing command after each fix
4. related wider regression command once the album scope is green

## Units and Boundaries

### Route Layer

- `src/app/(tabs)/gallery.tsx`
  - owns top-level gallery and albums tab orchestration
  - decides which image/albums branch renders
  - coordinates album sheets, prompts, and route transitions

- `src/app/album/[id].tsx`
  - owns single-album detail behavior
  - coordinates album info tab, photo tab, selection mode, prompts, and statistics

### Component Layer

- `src/components/gallery/**`
  - presentational or interaction subunits used by the route layer
  - should be validated independently only when route-level coverage is insufficient

### Test Layer

- route tests validate orchestration and guard paths
- component tests validate local behavior and edge states
- coverage scripts only provide evidence; they should not drive architectural changes

## Error Handling and Edge Cases

The design must explicitly verify the following edge cases where relevant:

- empty gallery state on the images tab
- empty album state in `album/[id]`
- hidden or inactive sheet callbacks when no album is selected
- compare actions with insufficient image-like selections
- selection-mode toggles when no visible files exist
- rename, notes, merge, export, and delete cancel paths
- missing album or missing file targets
- branch differences for grid, list, folder, timeline, and albums tab paths

## Testing Strategy

### Route Tests

- strengthen `src/app/(tabs)/__tests__/gallery.test.tsx`
- strengthen `src/app/album/__tests__/[id].test.tsx`
- use child mocks to keep route assertions focused and deterministic

### Component Tests

- extend only the components that block album-scope coverage from reaching 90%
- prefer behavior assertions over snapshots
- cover primary interaction plus key branch states

### Coverage Standard

Album scope is not complete until statements, branches, functions, and lines are all 90% or higher for the targeted album-related files.

## Verification

Expected verification order:

1. identify the narrowest existing commands for gallery and album tests
2. run the targeted test files
3. run an album-scope coverage command
4. fix the smallest verified issue
5. re-run the same command that failed
6. run a broader related regression command before claiming completion

The exact final command list may adapt to repository reality, but the evidence must show the album scope passing at 90% or better.

## Risks and Mitigations

- Risk: coverage is raised through low-value assertions.
  - Mitigation: require behavior and branch assertions, not snapshot padding.

- Risk: production code is refactored unnecessarily.
  - Mitigation: only edit production code after a failing targeted check identifies a real defect.

- Risk: route tests become brittle because they depend on full child rendering.
  - Mitigation: mock child components and focus on route ownership.

- Risk: unrelated repository churn interferes with the work.
  - Mitigation: keep edits isolated to album-scope files and do not touch unrelated user changes.

## Acceptance Criteria

- Album-related pages and components behave correctly for their existing workflows.
- Album-scope Jest coverage is at least 90% for statements, branches, functions, and lines.
- Verification commands are re-run after fixes and produce fresh passing evidence.
- No information architecture redesign is introduced.
