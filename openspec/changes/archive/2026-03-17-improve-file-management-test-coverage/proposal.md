## Why

The Files screen is one of the app's busiest surfaces, combining import, selection, folder browsing, trash recovery, routing, and batch actions in a single route. It already has partial unit and Maestro coverage, but key interaction branches are still only lightly exercised, which makes ongoing file-management work riskier and makes a 90%+ confidence bar impossible to prove today.

## What Changes

- Expand route-level tests for `src/app/(tabs)/index.tsx` so the Files screen covers its main behavior branches instead of only render-level checks.
- Add or strengthen focused unit tests for supporting file-management components and hooks where the route depends on callback wiring, folder mode, import results, trash flows, and selection actions.
- Upgrade the Maestro coverage for `tabs__index` and any linked journey flows so critical file-management interactions are asserted against seeded data rather than only checking that the page opens.
- Define a repeatable verification step for the file-management test surface that demonstrates unit coverage at or above 90% before implementation is considered complete.

## Capabilities

### New Capabilities

- `file-management-regression-coverage`: Automated unit and E2E coverage for the Files screen and its supporting file-management flows, with measurable coverage expectations for the targeted surface.

### Modified Capabilities

<!-- None. -->

## Impact

- Route tests: `src/app/(tabs)/__tests__/index.test.tsx`
- Files UI tests: `src/components/files/__tests__/`
- File-management hook tests: `src/hooks/files/__tests__/useFileManager.test.ts`
- E2E flows: `.maestro/flows/pages/tabs__index.yaml` and any affected journey flows
- Verification workflow: Jest coverage commands, Maestro parity/run commands, and test documentation if the workflow needs to be clarified
