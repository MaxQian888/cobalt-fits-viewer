## 1. Gallery Route Unit Coverage Hardening

- [x] 1.1 Audit existing gallery route tests against the modified requirements and list missing branch/action scenarios.
- [x] 1.2 Extend `src/app/(tabs)/__tests__/gallery.test.tsx` to cover uncovered route-owned branches, compare guard/success paths, and selection/album/batch orchestration flows.
- [x] 1.3 Update gallery route test fixtures and thin child doubles so new assertions stay deterministic and route-focused.

## 2. Gallery E2E Workflow Completion

- [x] 2.1 Update `.maestro/flows/pages/tabs__gallery.yaml` to assert complete gallery shell/action coverage (tabs, seeded files, album/viewer navigation, create/smart/duplicates, map round-trip).
- [x] 2.2 Update `.maestro/flows/journeys/gallery-to-viewer.yaml` to verify gallery-originated album/viewer navigation continuity and expected return context.
- [x] 2.3 Keep gallery flow registration aligned in `.maestro/suites/all-pages.yaml` and route parity mapping expectations.

## 3. Coverage Gate, Docs, And Verification

- [x] 3.1 Update `scripts/check-gallery-coverage.mjs` (and related scoped coverage wiring if needed) to enforce >=90% statements/branches/functions/lines for `src/app/(tabs)/gallery.tsx` with actionable failures.
- [x] 3.2 Update `docs/testing/e2e-maestro.md` so gallery unit and E2E entry points remain explicit for local and CI usage.
- [x] 3.3 Run `pnpm test:gallery:coverage` and `pnpm e2e:parity`, then run `pnpm e2e:android` when Maestro is available; record any environment blockers explicitly.
