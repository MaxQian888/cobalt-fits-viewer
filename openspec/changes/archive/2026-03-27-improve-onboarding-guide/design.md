## Context

The app already has:

- A full-screen, multi-step onboarding screen shown on first launch (`OnboardingScreen`) gated by a root-level `OnboardingGate`.
- A follow-up per-tab tooltip guide implemented with `TooltipGuideProvider` + `GuideTarget` wrappers and a step config (`src/lib/onboarding/guideSteps.ts`).
- Settings actions to reset onboarding and tooltip guide state, but the full-screen guide can only be shown again on the next app launch because the gate is not reactive to store changes.

This change focuses on making the onboarding experience repeatable during runtime and tightening the tooltip guide UX and wiring safety.

Constraints:

- Onboarding state is persisted via Zustand persist (AsyncStorage) and requires hydration gating to avoid flashes.
- E2E mode bypasses full-screen onboarding; changes should not introduce test flakiness.

## Goals / Non-Goals

**Goals:**

- Restart the full-screen onboarding guide immediately from settings without requiring an app relaunch.
- Add per-page skip controls to the tooltip guide while preserving the existing "Skip guide" (skip all) behavior.
- Prevent incorrect tooltip steps from appearing on the wrong UI element when guide wrappers/config drift (validate `GuideTarget` wiring).
- Keep onboarding/tooltip state transitions deterministic across first-run, restart, skip, and completion flows.

**Non-Goals:**

- Redesign the onboarding content, add new onboarding steps, or introduce new navigation routes unless required for restart behavior.
- Add analytics/telemetry for onboarding.
- Expand tooltip coverage beyond the existing tab pages in this change.

## Decisions

1. Make `OnboardingGate` reactive to onboarding store state (post-hydration).

Rationale:

- Today `OnboardingGate` reads `hasCompletedOnboarding` once after hydration and then holds local `showOnboarding` state. Resetting onboarding at runtime does not reopen the full-screen guide.
- Switching to a derived `showOnboarding = hydrated && !hasCompletedOnboarding` (with `hasCompletedOnboarding` coming from a Zustand selector) makes the guide re-open immediately when settings resets the store.

Alternative considered:

- Introduce a separate “show guide now” flag and keep `hasCompletedOnboarding` immutable after first completion.
  - Rejected: adds parallel state and increases the chance of inconsistent combinations.

2. Render the onboarding screen as a full-screen overlay rather than replacing the app tree (after hydration).

Rationale:

- Replacing children unmounts the navigation tree when restarting the guide, potentially losing in-progress UI state.
- An overlay blocks interaction while keeping the underlying app mounted, making “restart guide now” feel instantaneous and less disruptive.

Trade-off:

- Underlying screens may mount during first-run. The overlay should be shown as soon as hydration finishes to avoid exposing interactive UI.

3. Add a "Skip this page" control using the existing `skip()` action in the tooltip guide context.

Rationale:

- The provider already supports skipping the active page, but the UI currently only exposes "Skip guide" (skip all).
- Exposing per-page skip reduces annoyance for experienced users while still allowing discovery elsewhere.

4. Enforce `GuideTarget` name-to-config validation.

Rationale:

- `GuideStepConfig` already declares `targetName`, and `GuideTarget` already receives `name`, but the current implementation ignores `name`.
- When guide wrappers are refactored, an order mismatch can lead to the tooltip showing on the wrong element. Validating `name === stepConfig.targetName` prevents incorrect guidance.

Implementation note:

- In development builds, optionally log a warning when `name` does not match to help maintainers update configs.

5. E2E stability: disable tooltip guide in E2E mode (or seed it as completed).

Rationale:

- Tooltip overlays/popovers can block taps and introduce timing flakiness.
- Prefer a single, explicit E2E guard at the provider level so tests stay stable regardless of persisted onboarding state.

## Risks / Trade-offs

- [Hydration timing flash] → Keep a `hydrated` gate and only decide overlay visibility after persist hydration finishes.
- [Overlay stacking/navigation issues] → Ensure the onboarding overlay is rendered above the app container and blocks interaction (full-screen view).
- [Breaking existing tooltip guide usage] → Add validation in a non-breaking way: mismatches hide the tooltip rather than crashing; add/adjust unit tests to lock behavior.
- [I18n drift] → Add new translation keys for per-page skip and ensure both `en` and `zh` are updated in the same change.

## Migration Plan

- No data migration required; onboarding state is already persisted.
- On upgrade, existing users will not see onboarding unless they manually restart it from settings.
- If issues arise, rollback is safe by reverting the gate reactivity and keeping the old "next launch" behavior.

## Open Questions

- Should restart-guide open the onboarding immediately in-place (overlay) or navigate to a dedicated onboarding route to avoid mounting the app under the overlay on true first-run?
- Do we want to disable tooltip guide in E2E mode at runtime, or seed `hasCompletedTooltipGuide: true` in `bootstrapE2EFullScenario()` (centralized seed)?

