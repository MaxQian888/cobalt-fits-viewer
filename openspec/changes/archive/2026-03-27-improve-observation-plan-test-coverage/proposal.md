## Why

The observation-plan workflow on the Sessions page has grown to include conflict warnings,
reminder feedback, maintenance queues, batch actions, and plan-to-session conversion, but the
automated coverage is still uneven. The current E2E coverage only proves that the plan sheet opens
and closes, which leaves high-risk regressions in core planning flows easy to miss.

## What Changes

- Add focused unit and integration coverage for the observation-plan list and editor workflows,
  including validation, conflict handling, reminder feedback, maintenance filters, batch actions,
  and conversion guardrails.
- Add a deterministic Maestro journey for observation-plan workflows that goes beyond open/close and
  exercises creation, editing, and plan maintenance interactions from the Sessions tab.
- Add or refine seeded data and stable automation hooks needed to make observation-plan E2E flows
  reliable across local and CI runs.
- Add a targeted coverage verification path for observation-plan-owned modules with a minimum
  coverage goal of 90%.

## Capabilities

### New Capabilities

- `observation-plan-test-coverage`: Automated regression protection and focused coverage gating for
  the observation-plan page workflow.

### Modified Capabilities

- None.

## Impact

- Affected code: `src/app/(tabs)/sessions.tsx`, `src/app/(tabs)/__tests__/sessions.test.tsx`,
  `src/components/sessions/PlanObservationSheet.tsx`,
  `src/components/sessions/__tests__/PlanObservationSheet.test.tsx`, plan-related support component
  tests, `.maestro/flows/**`, `src/e2e/seed/fullScenario.ts`, and related test utilities or scripts.
- Affected behavior: no end-user feature change is expected, but the observation-plan UI may gain
  minimal test selectors or seeded states to support reliable automation.
- Dependencies/systems: Jest, `@testing-library/react-native`, Maestro flows, the E2E bootstrap
  seed state, and focused coverage reporting in the existing test toolchain.
