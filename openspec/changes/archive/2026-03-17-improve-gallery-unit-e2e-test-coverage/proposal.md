## Why

The gallery page is a high-frequency workflow surface, but recent UI/action growth increases the chance that route-level regressions slip through partial tests. We need a complete and repeatable test contract that validates both unit orchestration behavior and end-to-end browsing flows while keeping coverage at 90%+.

## What Changes

- Expand `src/app/(tabs)/gallery.tsx` route-level unit tests to cover key branch families and orchestration actions (tabs, selection, compare guards/happy path, album and batch actions).
- Add or harden Maestro gallery flows so they validate real seeded user journeys (gallery -> album/viewer/map -> back) instead of shallow screen checks only.
- Keep a dedicated gallery coverage gate that enforces >=90% statements/branches/functions/lines for the gallery route and fails with actionable output when below threshold.
- Synchronize route-to-flow parity and test docs so gallery test entry points remain discoverable and stable for local and CI usage.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `gallery-test-coverage`: strengthen requirements for complete gallery unit coverage, gallery-centered Maestro workflows, and strict route coverage gate behavior.

## Impact

- Affected code: `src/app/(tabs)/__tests__/gallery.test.tsx`, gallery route test harness mocks, and related gallery action assertions.
- Affected E2E flows: `.maestro/flows/pages/tabs__gallery.yaml`, `.maestro/flows/journeys/gallery-to-viewer.yaml`, and suite wiring under `.maestro/suites/`.
- Affected validation/docs: `scripts/check-gallery-coverage.mjs`, Jest gallery coverage config usage, and `docs/testing/e2e-maestro.md`.
- No public API contract changes; impact is in test reliability, regression prevention, and release confidence.