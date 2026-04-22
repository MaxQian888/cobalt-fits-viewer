# Album Gallery Hardening Design

## Summary

Harden the album-related gallery experience by fixing existing defects in the album scope and raising album-scope Jest coverage to at least 90% without changing the information architecture or introducing new user-facing features.

## Problem

The repository already has substantial gallery and album test coverage, but the album scope is still at risk in two areas:

- Route logic in `src/app/(tabs)/gallery.tsx` and `src/app/album/[id].tsx` contains many guarded branches and modal flows that are easy to regress.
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

- Non-gallery routes except where they are directly used by album flows.
- Broad store, hook, or infrastructure rewrites.
- CI policy changes outside what is required to run local verification.

## Approach

### 1. Establish the real failure surface

Run targeted gallery and album tests first, then run a coverage pass focused on the album scope. Use the results to separate:

- Real production bugs.
- Missing branch coverage.
- Test harness gaps.

This prevents speculative edits and keeps the work aligned with the user's request for minimal corrections.

### 2. Fix only proven album-scope defects

If a targeted run shows production behavior is wrong, apply the smallest valid repair in the affected album route or gallery component. Do not refactor simply to make tests easier.

**Typical acceptable fixes:**

- Incorrect guarded behavior in selection mode.
- Wrong close or cancel handling for album sheets or prompts.
- Incorrect routing from album-related actions.
- Album-specific empty-state or disabled-state regressions.

### 3. Fill route-level coverage first

Prioritize route tests for the two highest-risk screens:

- `src/app/(tabs)/gallery.tsx`
- `src/app/album/[id].tsx`

Route tests should isolate child complexity with mocks so assertions stay focused on route logic:

- Tab switching.
- Branch selection.
- Guarded action handling.
- Album modal and sheet orchestration.
- Selection reconciliation.
- Compare, delete, rename, notes, export, and merge flows.

### 4. Add component tests only where coverage still misses

After route coverage improves, inspect remaining album-scope coverage holes. Add or extend component tests only for components still leaving the scope under 90%.

**Priority order:**

1. Album action and orchestration components.
2. Album summary or empty-state components.
3. Selection and toolbar components that affect album actions.
4. Thumbnail/loading components when they gate album-related branches.

### 5. Re-verify with a narrow-to-broad command chain

Use a verification sequence that proves both correctness and regression safety:

1. Targeted album/gallery tests.
2. Album-scope coverage run.
3. Re-run the same failing command after each fix.
4. Run a broader related regression command once the album scope is green.

## Units and Boundaries

### Route Layer

- **`src/app/(tabs)/gallery.tsx`**
  - Owns top-level gallery and albums tab orchestration.
  - Decides which image/albums branch renders.
  - Coordinates album sheets, prompts, and route transitions.

- **`src/app/album/[id].tsx`**
  - Owns single-album detail behavior.
  - Coordinates album info tab, photo tab, selection mode, prompts, and statistics.

### Component Layer

- **`src/components/gallery/**`\*\*
  - Presentational or interaction subunits used by the route layer.
  - Should be validated independently only when route-level coverage is insufficient.

### Test Layer

- Route tests validate orchestration and guard paths.
- Component tests validate local behavior and edge states.
- Coverage scripts only provide evidence; they should not drive architectural changes.

## Error Handling and Edge Cases

The design must explicitly verify the following edge cases where relevant:

- Empty gallery state on the images tab.
- Empty album state in `album/[id]`.
- Hidden or inactive sheet callbacks when no album is selected.
- Compare actions with insufficient image-like selections.
- Selection-mode toggles when no visible files exist.
- Rename, notes, merge, export, and delete cancel paths.
- Missing album or missing file targets.
- Branch differences for grid, list, folder, timeline, and albums tab paths.

## Testing Strategy

### Route Tests

- Strengthen `src/app/(tabs)/__tests__/gallery.test.tsx`.
- Strengthen `src/app/album/__tests__/[id].test.tsx`.
- Use child mocks to keep route assertions focused and deterministic.

### Component Tests

- Extend only the components that block album-scope coverage from reaching 90%.
- Prefer behavior assertions over snapshots.
- Cover primary interaction plus key branch states.

### Coverage Standard

Album scope is not complete until statements, branches, functions, and lines are all 90% or higher for the targeted album-related files.

## Verification

Expected verification order:

1. Identify the narrowest existing commands for gallery and album tests.
2. Run the targeted test files.
3. Run an album-scope coverage command.
4. Fix the smallest verified issue.
5. Re-run the same command that failed.
6. Run a broader related regression command before claiming completion.

The exact final command list may adapt to repository reality, but the evidence must show the album scope passing at 90% or better.

## Risks and Mitigations

| Risk                                                                    | Mitigation                                                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Coverage is raised through low-value assertions.                        | Require behavior and branch assertions, not snapshot padding.                      |
| Production code is refactored unnecessarily.                            | Only edit production code after a failing targeted check identifies a real defect. |
| Route tests become brittle because they depend on full child rendering. | Mock child components and focus on route ownership.                                |
| Unrelated repository churn interferes with the work.                    | Keep edits isolated to album-scope files and do not touch unrelated user changes.  |

## Acceptance Criteria

- Album-related pages and components behave correctly for their existing workflows.
- Album-scope Jest coverage is at least 90% for statements, branches, functions, and lines.
- Verification commands are re-run after fixes and produce fresh passing evidence.
- No information architecture redesign is introduced.
