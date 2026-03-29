## Context

The Files screen at `src/app/(tabs)/index.tsx` is a high-churn route that coordinates import actions, selection state, folder browsing, trash flows, media routing, and several bottom sheets. The current test surface is uneven:

- `src/app/(tabs)/__tests__/index.test.tsx` covers a useful set of route behaviors, but it still relies on heavy child-component mocking and leaves several route branches lightly exercised.
- `src/components/files/__tests__/` and `src/hooks/files/__tests__/useFileManager.test.ts` already cover many leaf behaviors, but the route-to-hook wiring and some high-risk interaction combinations remain under-specified.
- `.maestro/flows/pages/tabs__index.yaml` currently proves that the Files tab opens, shows seeded entries, opens trash, and enters selection mode, but it does not yet validate deeper regression-sensitive interactions.
- The repo has no dedicated coverage threshold for the file-management surface, so "90%+" is not currently expressed as a repeatable verification target.

This change is cross-cutting because it spans route tests, component tests, hook tests, Maestro flows, and the verification workflow used to prove coverage.

## Goals / Non-Goals

**Goals:**

- Define a focused file-management test surface that can be measured consistently.
- Raise automated coverage for the Files screen and its direct supporting logic to 90% or higher for the targeted surface.
- Cover the highest-risk user paths: list/grid or folder presentation, selection actions, trash handling, import-result reporting, and media routing.
- Strengthen Maestro coverage for the Files tab using deterministic seed data and stable `testID` selectors.
- Keep the verification workflow easy to re-run during future file-management changes.

**Non-Goals:**

- Introducing new file-management product behavior beyond what is needed to make testing reliable.
- Setting a repo-wide 90% coverage threshold for unrelated modules.
- Automating native OS picker/camera/share dialogs end to end; those branches remain best covered by unit tests and mocks.

## Decisions

1. **Measure a targeted file-management surface instead of the whole repository**

The implementation will define a focused coverage surface around the Files route and the directly owned file-management modules that must stay stable, rather than trying to move repo-wide coverage. This keeps the goal achievable and honest to the user's request.

Likely coverage targets include:

- `src/app/(tabs)/index.tsx`
- `src/hooks/files/useFileManager.ts`
- The `src/components/files/` modules whose behavior is exercised or expanded by the route tests

Alternatives considered:

- Repo-wide threshold: too noisy and unrelated to the requested change.
- Route-only threshold: too narrow, because critical file-management behavior lives in supporting hooks and components.

2. **Use a layered strategy: route tests for orchestration, component/hook tests for detail, Maestro for integration smoke**

The route test will focus on Files-screen orchestration: which branch renders, which callbacks fire, which route is pushed, and which overlays/sheets are shown. Detailed visual and leaf-behavior assertions stay in component tests, while import/trash edge cases that are difficult to drive from the route remain in `useFileManager` tests. Maestro will validate that the real app still exposes the essential file-management controls under seeded data.

Alternatives considered:

- Pushing everything into route tests: too brittle and duplicate of leaf tests.
- Relying on Maestro for most coverage: too slow, flaky, and poorly suited for error branches.

3. **Expand Maestro around deterministic, app-owned interactions only**

The Files-tab Maestro flow will grow beyond "screen opens" to cover stable interactions such as entering selection mode, selecting visible items, opening the batch-action affordance if exposed, navigating into compare/stacking when seed data supports it, and returning safely. Flows will keep depending on seeded content and `e2e-action-*`/`e2e-screen-*` selectors rather than text-only assertions wherever possible.

Alternatives considered:

- Adding many new cross-route journeys first: useful later, but the fastest regression win is improving `tabs__index.yaml`.
- Covering import-from-picker flows in Maestro: not reliable because native picker and permission dialogs are outside app control.

4. **Make coverage verification explicit and reusable**

The change will define a repeatable coverage command or script for the targeted file-management surface and pair it with the existing parity and test commands. The goal is not only to add tests once, but to give future changes a stable way to prove the 90% bar without hand-assembled local commands.

Alternatives considered:

- Ad hoc one-off commands in PR notes: easy to lose and hard to reproduce.
- Hard-coding a new global Jest threshold immediately: higher enforcement value, but riskier until the targeted surface and command are stabilized.

## Risks / Trade-offs

- [Coverage can be inflated by shallow assertions] -> Mitigation: emphasize behavior-driven assertions, navigation outcomes, and side effects instead of snapshot-only additions.
- [Route tests may become fragile if they duplicate child-component coverage] -> Mitigation: keep child mocks minimal and move leaf rendering detail into existing component tests.
- [Maestro flows can become flaky when they depend on timing or OS surfaces] -> Mitigation: stay on seeded in-app actions, use stable `testID`s, and avoid native picker branches.
- [A 90% target may still be hard for some branch-heavy files] -> Mitigation: define the targeted surface explicitly and close the highest-risk uncovered branches first, adding helper tests where mocking is needed.

## Migration Plan

No runtime or data migration is required.

Implementation will land as test-only or verification-only changes:

- expand/add Jest tests for the targeted route, hooks, and components
- update Maestro page or journey flows for the Files tab
- add or document the focused coverage verification command

Rollback is straightforward: remove the new tests, flows, and verification glue without affecting production data or user-visible storage state.

## Open Questions

- Which exact files will be included in the targeted 90% coverage surface, and will the threshold apply to all metrics or the aggregated summary?
- Should the focused coverage command live as a dedicated `package.json` script, or is documenting the exact Jest invocation sufficient for now?
- Does the current E2E seed allow folder-mode coverage in Maestro, or should folder-mode remain unit-tested until a deterministic seed path exists?
