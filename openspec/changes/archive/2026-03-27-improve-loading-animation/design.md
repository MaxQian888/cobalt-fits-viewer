## Context

The app uses a mix of loading UI patterns:

- `LoadingOverlay` is the shared full-screen blocker used for import/export and other long-running actions. Today it appears/disappears abruptly and renders determinate progress with a static width bar.
- Gallery thumbnail loading uses small determinate progress bars (`ThumbnailLoadingBanner`, `ThumbnailProgressOverlay`) that update in discrete steps and can feel “jumpy”.
- Some screens (notably the FITS viewer) already use more polished progressive loading UI (Skeleton shimmer/pulse + a tuned spinner), which makes the rest of the app feel inconsistent.

The codebase already includes `AnimatedProgressBar` (Reanimated-based) that can be reused to standardize progress animation without adding new dependencies.

Constraints:

- UI stack: HeroUI Native components + Uniwind (Tailwind classes) + React Native Reanimated.
- Loading UI is used across multiple routes; changes should be API-compatible and low-risk.
- Avoid introducing heavyweight animation dependencies (e.g., Lottie) for this polish pass.

## Goals / Non-Goals

**Goals:**

- Make `LoadingOverlay` feel smoother and more intentional via animated visibility (entrance and exit) and improved determinate progress rendering.
- Standardize determinate progress bars used during thumbnail loading to animate smoothly (remove abrupt width jumps).
- Keep loading UI consistent (spacing, typography, progress presentation) and aligned with the existing app visual language.
- Establish motion/accessibility expectations for loading indicators so future UI stays consistent.

**Non-Goals:**

- Redesign or expand the FITS viewer’s existing progressive loader (treat it as a reference pattern, not a target for change).
- Replace every inline spinner across the app; this change focuses on the shared overlay and thumbnail-related progress indicators.
- Add new animation/asset pipelines or external dependencies purely for visuals.

## Decisions

1. Animate `LoadingOverlay` visibility internally (do not rely on callers).

Rationale:

- Many screens currently mount/unmount the overlay via `visible`. If the component returns `null` immediately when `visible` becomes false, exit animation cannot run.
- Implement an internal `shouldRender` gate + Reanimated shared values for opacity/scale, so the overlay can animate out and unmount only after completion.

Alternatives considered:

- Only animate entrance and accept abrupt unmount.
  - Rejected: the biggest perceived rough edge is the hard cut on completion.
- Push responsibility to each caller (wrap overlay in an animated container per screen).
  - Rejected: cross-cutting duplication and higher risk of inconsistent behavior.

2. Reuse the existing `AnimatedProgressBar` for determinate progress.

Rationale:

- It already uses Reanimated and provides smooth width transitions with a single `progress` number.
- This reduces bespoke progress-bar implementations and ensures a consistent feel across overlay + thumbnail UI.

Implementation notes:

- Treat `percent` as determinate when `percent != null` (including `0`) to avoid layout shifts.
- Clamp to `[0, 100]` to prevent overshoot from rounding or partial totals.

3. Keep `LoadingOverlay` props backward-compatible; add small optional affordances only if needed.

Rationale:

- The overlay is used by multiple routes with different progress details (import stats, export phase, generic loading).
- Preserve the existing API and only add optional props for animation/motion control if requirements demand it (e.g., `reduceMotionOverride` for tests).

4. Motion safety: support a reduced-motion path without changing behavior by default.

Rationale:

- Loading UI is animation-heavy by nature. Providing a “reduced motion” path prevents accessibility regressions.
- Prefer a conservative approach: when reduced motion is enabled, keep loading indicators functional but remove non-essential transitions (no scale, shorter fades, no shimmer-like effects in these components).

Alternatives considered:

- Ignore reduced-motion support for now.
  - Rejected: this is a cross-cutting UI component; setting expectations here prevents future rework.

## Risks / Trade-offs

- [Animation complexity] → Keep the animation surface small (opacity + subtle scale) and default durations short; avoid gesture/interaction coupling.
- [Test stability with Reanimated] → Ensure the component remains testable via existing text assertions; avoid timing-dependent tests.
- [Perceived regressions] → Maintain the existing layout and content hierarchy; improve motion and progress smoothness without a visual redesign.
- [Performance] → Avoid blur effects and large animated shadows; prefer simple opacity/transform animations that run on the UI thread.

## Migration Plan

- No data migration required.
- Rollout is a pure UI change; rollback is a simple revert of the shared components.
- Validate visually on at least one long-running flow (import with progress and cancel; thumbnail generation banner; export in viewer/convert).

## Open Questions

- Should reduced-motion behavior be wired to a global app setting (in addition to system accessibility), or is system-only sufficient?
- Do we want to expose a single shared `LoadingIndicator` component for inline spinners now, or leave that for a follow-up once the overlay work lands?

