## Gallery Test Gap Audit (Task 1.1)

Date: 2026-03-17
Scope: `gallery-test-coverage` modified requirements in this change

### Findings Summary

- Unit test coverage was already strong for compare success/guard and album/batch orchestration actions.
- The main missing branch assertion was an explicit empty-albums tab shell case.
- Maestro flows covered gallery paths, but lacked explicit assertions for some action entry points and post-back tab-context continuity checks.
- E2E documentation had stale journey-count metadata (`5` vs current `6`).

### Missing Scenarios Identified

1. Empty albums-tab shell branch with no albums available was not asserted explicitly in route tests.
2. Gallery page flow did not assert visibility of create/smart/duplicate/map entry points before interaction.
3. Gallery journey flow did not explicitly assert tab-context continuity after navigating back from album/viewer.
4. E2E docs did not reflect current journey inventory and did not call out gallery-only flow entry commands.

### Implementation Mapping

- Unit test + fixture updates:
  - `src/app/(tabs)/__tests__/gallery.test.tsx`
- Maestro flow updates:
  - `.maestro/flows/pages/tabs__gallery.yaml`
  - `.maestro/flows/journeys/gallery-to-viewer.yaml`
- Coverage gate diagnostics:
  - `scripts/check-gallery-coverage.mjs`
- E2E docs refresh:
  - `docs/testing/e2e-maestro.md`

### Verification And Blockers

- `pnpm test --runInBand --runTestsByPath "src/app/(tabs)/__tests__/gallery.test.tsx"`: pass (`23/23`).
- `pnpm test:gallery:coverage`: pass (`99.61/96.58/100/100` for `src/app/(tabs)/gallery.tsx`).
- `pnpm e2e:parity`: pass (`35/35` page-route mappings).
- `pnpm e2e:android`: blocked in current environment because `maestro` command is not installed (`'maestro' is not recognized ...`).
