## Why

The settings area now has broad route coverage on paper, but most route tests only assert that a component export exists, and the current Maestro flows mostly verify page reachability instead of real settings behavior. That leaves a large blind spot around regressions in settings navigation, search, picker interactions, destructive actions, and store-driven UI, while the current settings-focused coverage baseline remains far below the requested 90% target.

## What Changes

- Replace placeholder route-export tests under `src/app/settings/__tests__/` and `src/app/(tabs)/__tests__/settings.test.tsx` with behavior-driven tests that render actual settings screens and verify key interactions, navigation affordances, modal/picker state, and destructive-action flows.
- Expand settings-area component tests so the hub, section screens, and processing subsections each have explicit assertions for their primary states and user actions instead of relying on indirect coverage.
- Strengthen Maestro coverage for the settings hub and settings journey flows to verify search filtering, empty states, navigation across all categories, and representative controls inside the major settings subsections.
- Add a repeatable settings coverage verification workflow that measures the settings area as a bounded surface and fails when statements, branches, functions, or lines drop below 90%.

## Capabilities

### New Capabilities
- `settings-test-coverage`: Defines the required behavior, E2E validation, and coverage thresholds for the settings hub and its child settings screens.

### Modified Capabilities
- None.

## Impact

- Unit tests: `src/app/(tabs)/__tests__/settings.test.tsx`, `src/app/settings/__tests__/*.test.tsx`, and `src/components/settings/**/__tests__/*.test.tsx`
- Settings routes/components: `src/app/settings/*.tsx`, `src/components/settings/**/*.tsx`, and `src/components/settings/processing/**/*.tsx`
- E2E flows: `.maestro/flows/pages/tabs__settings.yaml`, `.maestro/flows/pages/settings__index.yaml`, `.maestro/flows/journeys/settings-navigation.yaml`, and any new shared settings subflows
- Verification/tooling: Jest coverage commands/configuration, route-parity-safe Maestro assertions, and any helper utilities needed to scope 90%+ settings coverage
