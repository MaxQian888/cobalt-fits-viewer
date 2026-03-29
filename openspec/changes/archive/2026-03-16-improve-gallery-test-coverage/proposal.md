## Why

`src/app/(tabs)/gallery.tsx` is one of the app's busiest orchestration screens, but its route-level test coverage is still shallow: the current Jest suite only verifies media routing and tab presence, while the Maestro flow only checks tab switching, opening the create-album modal, and map navigation. As gallery behavior keeps expanding across view modes, selection workflows, and album actions, regressions can slip through without a stronger page-level unit and E2E safety net.

## What Changes

- Expand the gallery route unit tests to cover the screen's major branches and user flows, including empty states, grid/list/folder/timeline rendering, image versus album tabs, selection-mode actions, compare/map navigation, and album sheet/prompt orchestration.
- Add or refine deterministic test seams for the gallery route where needed, such as stable selectors and mockable state transitions that do not change production behavior.
- Extend Maestro coverage for the gallery page and gallery-centered journeys so seeded E2E runs verify the important navigation and interaction paths instead of only smoke-checking the tab shell.
- Add a repeatable verification path that proves the gallery page test target stays at or above 90% coverage during implementation and future maintenance.

## Capabilities

### New Capabilities

- `gallery-test-coverage`: Define the required automated verification matrix and coverage threshold for the gallery route, including page-level Jest coverage and gallery-focused Maestro flows.

### Modified Capabilities

<!-- None -->

## Impact

- Route screen and test seams: `src/app/(tabs)/gallery.tsx`, `src/app/(tabs)/__tests__/gallery.test.tsx`
- Supporting gallery selectors or interaction surfaces if gaps are discovered: `src/components/gallery/GalleryHeader.tsx`, `src/components/gallery/GallerySelectionToolbar.tsx`, `src/components/gallery/AlbumsTabContent.tsx`
- E2E flows and seeded navigation coverage: `.maestro/flows/pages/tabs__gallery.yaml`, `.maestro/flows/journeys/gallery-to-viewer.yaml`, `.maestro/flows/common/*.yaml`
- Verification and docs updates for the 90% threshold workflow: `package.json`, `jest.config.js`, `docs/testing/e2e-maestro.md`, `scripts/*`
- Seed data only if the existing E2E scenario is insufficient: `src/e2e/seed/fullScenario.ts`
