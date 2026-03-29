## 1. Runtime Onboarding Restart

- [x] 1.1 Update `OnboardingGate` to derive visibility from `useOnboardingStore(hasCompletedOnboarding)` after persist hydration (restart should take effect immediately).
- [x] 1.2 Render `OnboardingScreen` as a full-screen overlay that blocks interaction (avoid unmounting the navigation tree on restart).
- [x] 1.3 Update the settings "Restart Guide" action to reopen onboarding in the same session and adjust confirmation copy (en/zh) to match behavior.
- [x] 1.4 Ensure E2E mode still bypass onboarding UI regardless of persisted state and runtime restarts.

## 2. Tooltip Guide Controls And Wiring Safety

- [x] 2.1 Add a "Skip this page" control to the tooltip guide UI and wire it to the existing `skip()` behavior.
- [x] 2.2 Validate `GuideTarget` wiring by requiring `GuideTarget.name` to match the configured `targetName` for the active step before rendering a tooltip.
- [x] 2.3 Update tooltip guide completion logic so completing or skipping the final remaining page marks the tooltip guide as completed.
- [x] 2.4 Disable tooltip guide activation in E2E mode (provider-level guard or bootstrap seeding) to avoid overlay-driven test flakiness.
- [x] 2.5 Add/adjust i18n keys for the new per-page skip action in both `en` and `zh`.

## 3. Tests And Verification

- [x] 3.1 Update/add unit tests for `GuideTarget` to cover name-to-config validation and the new per-page skip control.
- [x] 3.2 Update/add tests for tooltip guide completion semantics when pages are skipped.
- [x] 3.3 Update/add tests to verify onboarding can be restarted during runtime without an app relaunch (gate reacts to store reset).
- [ ] 3.4 Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test`.
- [ ] 3.5 Run `pnpm e2e:parity` if any route-level behavior changes and confirm onboarding/tooltips do not interfere in E2E mode.
