## Why

The target management surface still has risk around end-to-end usage continuity: users move across list, detail, stats, batch actions, and route transitions, but current automated validation is not yet a fully explicit workflow contract. We need a dedicated test-completion pass now to prevent regressions while target features keep evolving.

## What Changes

- Expand route-level unit tests for target management screens so they validate full user-visible behaviors, not only shallow route wiring.
- Add or tighten E2E route flows for targets list, target detail, and target stats, including cross-route navigation and key action loops.
- Formalize a 90%+ coverage gate for target management route surfaces and align CI/local commands with deterministic checks.
- Standardize test fixtures and selectors needed to keep target-management tests stable and reproducible.

## Capabilities

### New Capabilities

- `target-management-test-coverage`: Define required unit, E2E, and coverage-threshold behavior for the target management workflow.

### Modified Capabilities

<!-- None -->

## Impact

- Route screens and tests: `src/app/(tabs)/targets.tsx`, `src/app/(tabs)/__tests__/targets.test.tsx`, `src/app/target/[id].tsx`, `src/app/target/__tests__/[id].test.tsx`, `src/app/target/stats.tsx`, `src/app/target/__tests__/stats.test.tsx`
- Target-related component tests where behavior seams are exercised by routes (for example batch actions, filters, and detail actions): `src/components/targets/**/__tests__/*.test.tsx`
- Maestro parity and journey coverage: `.maestro/flows/pages/tabs__targets.yaml`, `.maestro/flows/pages/target__param_id.yaml`, `.maestro/flows/pages/target__stats.yaml`, `.maestro/flows/journeys/target-workflow.yaml`
- Coverage and command contracts: `scripts/check-targets-coverage.mjs`, `package.json`, `docs/testing/e2e-maestro.md`
