## Why

Loading states are frequent in the app (import/export, thumbnail generation, FITS parsing/rendering), but the current loading animations are inconsistent and sometimes feel abrupt (hard cuts on show/hide, progress bars that jump, and mixed patterns between spinner-only vs. skeleton/progressive states). Polishing and standardizing loading feedback improves perceived performance and makes long-running operations feel more trustworthy.

## What Changes

- Update the shared `LoadingOverlay` to feel more “native” and less abrupt (animated entrance/exit, smoother determinate progress rendering, and clearer hierarchy for message + details).
- Standardize determinate progress bars used in gallery thumbnail loading UI to animate smoothly (avoid visual “jumping” on rapid progress updates).
- Provide a consistent loading indicator pattern (sizes/colors/spacing) so screens and sheets do not re-invent their own loading presentation.
- Add accessibility and motion-safety expectations for loading UI (e.g., sensible defaults and a path to reduce motion where applicable).

## Capabilities

### New Capabilities

- `loading-feedback`: Define expected behavior for determinate/indeterminate loading indicators across the app (overlay, banners, inline progress), including animation smoothness, visual consistency, and motion/accessibility considerations.

### Modified Capabilities

<!-- None -->

## Impact

- Shared UI: `src/components/common/LoadingOverlay.tsx`, `src/components/common/AnimatedProgressBar.tsx` (and potentially a new shared loading indicator component under `src/components/common/`).
- Gallery UI: `src/components/gallery/ThumbnailLoadingBanner.tsx`, `src/components/gallery/ThumbnailProgressOverlay.tsx`.
- Screens using the overlay: `src/app/(tabs)/index.tsx`, `src/app/convert/index.tsx`, `src/app/stacking/index.tsx`, `src/app/header/[id].tsx`, `src/app/viewer/[id].tsx`.
- Tests: update/add component tests for loading UI behavior and ensure existing Jest snapshots/assertions remain stable.

