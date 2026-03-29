## 1. Expand The Gallery Route Jest Harness

- [x] 1.1 Refactor `src/app/(tabs)/__tests__/gallery.test.tsx` into a fixture-driven route harness for router, hooks, stores, toast/logger, and gallery child-component doubles.
- [x] 1.2 Add route-level tests for the primary screen branches: empty images state, default grid or list rendering, folder grouping, timeline rendering, and albums tab rendering.
- [x] 1.3 Add route-level tests for orchestration actions and guard paths: compare success and failure, map and report actions, add-to-album, batch rename and delete, and album sheet or prompt flows.

## 2. Add Only The Test Seams The Route Needs

- [x] 2.1 Add or refine stable `e2e-` selectors on `src/app/(tabs)/gallery.tsx` and immediate gallery interaction surfaces only where Jest or Maestro cannot target an action deterministically today.
- [x] 2.2 Keep the gallery E2E seed data sufficient for the new flows, updating `src/e2e/seed/fullScenario.ts` only if a required gallery journey cannot be expressed with the existing seeded files or album.

## 3. Deepen Gallery Maestro Coverage

- [x] 3.1 Expand `.maestro/flows/pages/tabs__gallery.yaml` so the gallery page flow validates seeded content and any newly required gallery actions or selectors.
- [x] 3.2 Update `.maestro/flows/journeys/gallery-to-viewer.yaml` so the journey opens seeded album or media items from the gallery UI and verifies back navigation returns to the expected gallery context.
- [x] 3.3 Run `pnpm e2e:parity` and fix any route-to-flow or selector issues introduced by the gallery E2E changes.

## 4. Add The Gallery Coverage Gate

- [x] 4.1 Add a dedicated gallery coverage verification path in `package.json` and, if needed, a small `scripts/` helper that targets `src/app/(tabs)/gallery.tsx` reliably across local shells and CI.
- [x] 4.2 Document how to run the gallery route Jest coverage check and the 90% threshold expectation in the most relevant testing documentation.

## 5. Verify The Change

- [x] 5.1 Run the focused gallery Jest suite and confirm the expanded route-level assertions pass.
- [x] 5.2 Run the dedicated gallery coverage verification path and confirm `src/app/(tabs)/gallery.tsx` meets or exceeds 90% statements, branches, functions, and lines.
- [x] 5.3 Run broader validation for the touched surfaces, including `pnpm test`, and note whether full Android Maestro execution was performed locally.
