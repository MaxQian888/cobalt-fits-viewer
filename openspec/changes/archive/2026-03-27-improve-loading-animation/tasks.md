## 1. Shared Loading Utilities

- [x] 1.1 Add a shared determinate progress helper (clamp + integer percent formatting) and use it from loading UI components.
- [x] 1.2 Add a reduced-motion signal (system accessibility or app setting hook) that components can consult to disable non-essential transitions.

## 2. LoadingOverlay Polish

- [x] 2.1 Refactor `LoadingOverlay` to animate show/hide internally (fade in/out and optional subtle scale) without requiring callers to change how they toggle `visible`.
- [x] 2.2 Update `LoadingOverlay` determinate progress behavior: render progress UI when `percent != null` (including `0`), clamp to `0-100`, and avoid layout shift as progress updates.
- [x] 2.3 Replace the overlay’s static progress bar with the shared `AnimatedProgressBar` for smooth width transitions.
- [x] 2.4 Wire reduced-motion behavior into `LoadingOverlay` so non-essential transitions are removed while preserving indicator/message/progress.

## 3. Thumbnail Loading Progress Polish

- [x] 3.1 Update `ThumbnailLoadingBanner` to use the shared determinate progress helper and render its progress bar via `AnimatedProgressBar`.
- [x] 3.2 Update `ThumbnailProgressOverlay` to use the shared determinate progress helper and render its progress bar via `AnimatedProgressBar`.

## 4. Tests and Verification

- [x] 4.1 Extend `LoadingOverlay` unit tests to cover `percent=0` determinate rendering, clamping behavior, and reduced-motion mode (if testable).
- [x] 4.2 Update or add tests for thumbnail loading components only as needed to keep assertions stable after swapping progress bar implementation.
- [x] 4.3 Run `pnpm test` and `pnpm typecheck` to validate no regressions; run `pnpm lint` if ESLint-relevant files were changed.
- [x] 4.4 Confirm `openspec status --change "improve-loading-animation"` reports all apply-required artifacts complete.
