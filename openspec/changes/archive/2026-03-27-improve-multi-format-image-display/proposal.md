## Why

The app can import many image formats (FITS/XISF/SER and common raster formats like PNG/JPEG/TIFF/HEIC/RAW), but the current viewer render path is largely mono FITS-centric. Color sources (raster RGB and scientific RGB cubes) can appear as luminance-with-colormap or as separate “frames”, which is confusing and makes Viewer/Compare/Thumbnails look inconsistent.

## What Changes

- Add a format-aware render mode for images with RGB data:
  - `true-color`: display the original/composited RGB image.
  - `scientific-luminance`: display a derived luminance plane through the existing stretch + colormap pipeline.
- Render scientific RGB cubes (e.g., FITS/XISF/SER converted to a 3-plane cube) as a single color composite in `true-color` mode instead of forcing users to flip between three frames.
- Default render mode by source format:
  - Raster formats default to `true-color`.
  - Scientific formats default to `scientific-luminance` unless detected as an RGB cube, where `true-color` becomes the default.
- Unify rendering behavior across Viewer, Compare, Quick Look, and thumbnail generation so the same file looks consistent everywhere.
- Update Viewer UI to surface the render mode toggle only when applicable and to avoid presenting irrelevant controls for the selected mode.
- Add targeted tests for render-mode selection, RGB cube compositing, and thumbnail/compare consistency.

## Capabilities

### New Capabilities

- `multi-format-image-display`: Format- and color-aware rendering modes (true-color vs scientific luminance) across Viewer/Compare/Thumbnails, including RGB cube compositing and consistent defaults.

### Modified Capabilities

<!-- None. -->

## Impact

- Viewer rendering and UI:
  - Add render-mode state (and defaulting rules) to the viewer state model and controls.
  - Adjust Pixel Inspector / histogram presentation for true-color sources (while preserving existing luminance stats).
- Render pipeline:
  - Introduce a shared “render to RGBA” helper that can produce RGBA from either mono pixels (existing) or RGB channels (new), so Viewer/Compare/Thumbnails don’t drift.
- Gallery:
  - Update thumbnail generation for scientific RGB cubes to use RGB compositing when available (raster thumbnails already use decoded RGBA).
- i18n:
  - New strings for the render mode toggle and any mode-specific labels/help text.
- Tests:
  - Extend unit tests for the new render helper and for Viewer/Compare/thumbnail behavior on representative mono and RGB inputs.

