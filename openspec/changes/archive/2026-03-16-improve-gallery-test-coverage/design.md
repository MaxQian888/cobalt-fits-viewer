## Context

`src/app/(tabs)/gallery.tsx` is a route-level orchestration screen that coordinates gallery data, album data, selection mode, filters, navigation, and more than a dozen sheet or modal surfaces. It has several mutually exclusive render branches: empty images state, default grid or list rendering, folder-grouped rendering, timeline sections, and the albums tab. The route also owns the callback wiring for compare, map, batch actions, album actions, and prompt visibility.

The current route-level Jest suite only verifies media routing and tab visibility. The current Maestro page flow for gallery validates the screen shell, tab switching, the create-album entry point, and map navigation, while the gallery journey still deep-links into downstream routes instead of proving that gallery-originated navigation works end to end.

Constraints for this change:

- Follow the existing Expo Router, Jest, React Native Testing Library, and Maestro patterns already used in the repo.
- Preserve the existing gallery child-component tests instead of duplicating their rendering logic at the route level.
- Keep production code changes limited to safe test seams, such as stable selectors or exposing deterministic interaction surfaces.
- Avoid brittle assertions tied to thumbnail loading internals, localization text that can change, or non-deterministic async timing.

## Goals / Non-Goals

**Goals:**

- Raise confidence in `GalleryScreen` by covering its primary render branches and orchestration callbacks with a deterministic route-level Jest harness.
- Deepen gallery Maestro coverage so the page flow and journey flow validate seeded gallery interactions instead of only the tab shell.
- Make the 90% target measurable with a dedicated gallery coverage verification path that is reliable in PowerShell and CI.
- Keep the implementation localized to the gallery route, its immediate selector surfaces, and existing test tooling.

**Non-Goals:**

- Re-test every gallery child component or gallery library utility that already has its own focused suite.
- Raise repository-wide coverage to 90%.
- Redesign gallery UI, album logic, or thumbnail behavior beyond what is required for reliable automated tests.
- Add new E2E infrastructure beyond the existing Maestro suite and seeded E2E mode.

## Decisions

1. Use a route-harness approach for Jest with mutable fixtures and thin child doubles.

Rationale:

- `GalleryScreen` is primarily orchestration code. The most valuable tests are the ones that verify which branch the route chooses, what data it passes down, and which callbacks it fires.
- Small test doubles for `ThumbnailGrid`, `GalleryHeader`, `AlbumsTabContent`, and the sheet or modal surfaces let the suite drive route callbacks without re-testing leaf components that already have their own unit tests.

Alternatives considered:

- Render the full real gallery tree.
  - Rejected because it is slower, noisier, and more brittle, especially around thumbnail loading and child-component internals.
- Add only more child-component tests.
  - Rejected because route-only branches and callback wiring would still be under-covered.

2. Cover the route by branch families instead of trying to enumerate every prop combination.

Rationale:

- The gallery route has many state combinations, but the coverage gaps cluster around a manageable set of mutually exclusive render branches and guard conditions.
- A compact matrix can reach 90%+ route coverage without turning the test file into an unmaintainable permutation table.

Branch families to target:

- Images tab: empty state, default grid or list rendering, folder grouping, and timeline sections
- Albums tab: filtered album rendering plus create and duplicate entry points
- Selection workflows: select-all, add-to-album, compare success path, compare guard path, batch rename, and batch delete
- Album actions: rename, edit notes, statistics, export, merge, pin toggle, and delete
- Utility actions: map, report, search-driven display changes, and selection reconciliation

Alternatives considered:

- One giant integration-style test that walks the whole screen.
  - Rejected because failures would be hard to diagnose and maintain.
- One hyper-specific test per branch line.
  - Rejected because it would overfit to implementation details.

3. Add stable `e2e-` selectors only where Maestro cannot rely on seeded text alone.

Rationale:

- The repo already uses `e2e-` selectors for route roots and key actions, and the gallery surface already exposes a few.
- Seeded filenames and album names are appropriate for some assertions, but icon-only buttons, selection-toolbar actions, and long-press entry points are better served by explicit selectors.

Alternatives considered:

- Use text-only Maestro selectors everywhere.
  - Rejected because localization and icon-only controls make that approach fragile.
- Add selectors broadly to every gallery leaf node.
  - Rejected because it creates unnecessary production churn.

4. Enforce the 90% target with a gallery-specific coverage command or script.

Rationale:

- Whole-repo coverage can hide route-level gaps.
- The Expo Router path `src/app/(tabs)/gallery.tsx` is awkward to target consistently from ad hoc shell invocations, so the repo needs one owned verification path that local and CI runs can share.

Alternatives considered:

- Rely only on `pnpm test:coverage`.
  - Rejected because it does not enforce a gallery-specific bar.
- Leave coverage validation manual.
  - Rejected because it is not repeatable or enforceable.

5. Update gallery E2E so the journey proves gallery-originated navigation.

Rationale:

- The current `gallery-to-viewer.yaml` flow verifies downstream screens but still bypasses gallery navigation by deep-linking directly into viewer and editor.
- The seeded E2E dataset already contains multiple FITS files, a video, and an album, so the journey can become gallery-driven without new infrastructure.

Alternatives considered:

- Keep deep-link navigation in the journey.
  - Rejected because it does not protect the gallery behavior the change is targeting.
- Move every gallery interaction into the page flow.
  - Rejected because the page flow should remain a lighter smoke test than the journey flow.

## Risks / Trade-offs

- [Route harness drift from real children] -> Keep mocks thin and props-oriented, and rely on the existing child-component suites for leaf behavior.
- [Coverage looks high but misses real regressions] -> Favor behavior assertions for branch families and guard paths instead of snapshots or trivial line execution.
- [Maestro selection flows become flaky] -> Prefer seeded content and explicit `e2e-` selectors, and keep the deeper journey limited to deterministic actions.
- [Coverage gate behaves differently across shells] -> Use one repo-owned script or package entry so local and CI runs share the same invocation path.
- [Scope creeps into gallery feature work] -> Restrict production code changes to non-invasive selectors and seams unless a real bug is uncovered while writing tests.

## Migration Plan

- No user data migration or staged rollout is required.
- Implement in this order: expand the route-level Jest harness, add any missing selectors or seams, deepen the Maestro flows, add the gallery coverage verification path, and then validate with targeted Jest coverage plus `pnpm e2e:parity`.
- Rollback is a straightforward revert of the test additions and any supporting selectors or scripts.

## Open Questions

- The remaining implementation choice is whether the gallery coverage gate should live as a dedicated `package.json` script or a small `scripts/` wrapper. Either is acceptable as long as it is cross-platform and CI-safe.
