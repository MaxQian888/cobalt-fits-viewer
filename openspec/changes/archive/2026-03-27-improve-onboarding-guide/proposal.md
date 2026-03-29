## Why

New users currently get a solid first-launch onboarding, but it is hard to revisit without restarting the app and the follow-up tooltip guide lacks some basic controls and guardrails. Improving the onboarding guide reduces time-to-first-success and lowers support burden by making key workflows discoverable and repeatable.

## What Changes

- Allow restarting the full-screen onboarding guide immediately from in-app settings (no app relaunch required).
- Improve the tooltip guide experience:
  - Add a "Skip this page" action alongside the existing "Skip guide" option.
  - Validate `GuideTarget` wiring so a mismatch between a target wrapper and the configured step does not show the wrong tooltip.
- Ensure onboarding/tooltip state transitions remain consistent (first-run, restart, skip, completion) and remain compatible with E2E mode.

## Capabilities

### New Capabilities

- `onboarding-restart`: Restart the full-screen onboarding flow on-demand from settings during runtime, with correct state handling and no app restart requirement.
- `tooltip-guide-controls`: Provide per-page skip controls and enforce/validate guide target configuration so the right tips appear on the right UI elements.

### Modified Capabilities

<!-- None -->

## Impact

- UI: `OnboardingGate` / root layout gating, settings screen actions, tooltip popover UX.
- State: onboarding + tooltip guide Zustand store semantics and persistence behavior.
- i18n: may require new strings for per-page skip and/or messaging tweaks.
- Tests/E2E: update unit tests for store/guide components and ensure E2E bootstrap continues to bypass onboarding.

