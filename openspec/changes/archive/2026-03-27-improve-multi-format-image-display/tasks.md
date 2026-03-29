## 1. Foundations

- [x] 1.1 Add `ViewerRenderMode` type plus helpers for mode availability/defaulting/clamping (per specs `multi-format-image-display`)
- [x] 1.2 Implement shared “render to RGBA” helper for `scientific-luminance` using existing `fitsToRGBA` / processing executor
- [x] 1.3 Implement `true-color` RGB compositing path from `rgbChannels` (including deterministic luminance derivation for luminance mode)
- [x] 1.4 Add chunked/preview rendering for the RGB compositing path to keep large images responsive

## 2. Viewer Integration

- [x] 2.1 Add render-mode state to viewer store and ensure it clamps to supported modes on file changes
- [x] 2.2 Update Viewer rendering flow to use the shared render helper and prefer decoded raster RGBA in `true-color` mode
- [x] 2.3 Add Viewer UI toggle for render mode (only when both modes are supported) and ensure colormap control does not affect `true-color`
- [x] 2.4 Hide/disable misleading frame controls for 3-plane RGB cubes when in `true-color` mode
- [x] 2.5 Update Pixel Inspector (and any metadata overlays) to behave sensibly in `true-color` mode (no regressions for mono)

## 3. Compare and Quick Look Consistency

- [x] 3.1 Update Compare view to apply the same render-mode defaulting and rendering rules as Viewer
- [x] 3.2 Update Quick Look modal to apply the same render-mode defaulting and rendering rules as Viewer

## 4. Thumbnail Consistency

- [x] 4.1 Update thumbnail generation for scientific RGB cubes to use a composited `true-color` render by default
- [x] 4.2 Ensure raster thumbnails remain `true-color` and stay consistent with Viewer defaults

## 5. Tests and i18n

- [x] 5.1 Add unit tests for render-mode defaulting/clamping and RGB compositing (mono + RGB inputs)
- [x] 5.2 Add regression tests covering Viewer/Compare rendering mode behavior for representative raster + scientific files
- [x] 5.3 Add i18n strings for the render mode toggle and any new labels/help text (en + zh)

## 6. Verification

- [x] 6.1 Run `pnpm typecheck`
- [x] 6.2 Run `pnpm lint`
- [x] 6.3 Run `pnpm test`
