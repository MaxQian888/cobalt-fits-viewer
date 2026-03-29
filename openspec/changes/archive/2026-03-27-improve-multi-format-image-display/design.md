## Context

Today the app can import a wide range of image formats, but the Viewer render pipeline is primarily built around mono scientific pixels:

- `parseImageBuffer()` returns either:
  - scientific `pixels` (Float32Array) for FITS/XISF/SER (SER/XISF converted to FITS), and sometimes `rgbChannels` for 3-plane cubes, or
  - raster decode results including `rgba` + derived `pixels` (luminance) + `rgbChannels` for PNG/JPEG/TIFF/HEIC/RAW, etc.
- The Viewer currently renders by running `pixels` through `fitsToRGBA(...)` (or the processing executor) which always maps a scalar plane through stretch + colormap.
- As a result:
  - raster color images are effectively treated as luminance data (color is not shown), and
  - scientific RGB cubes appear as a 3-frame “data cube” rather than a single color composite.

Constraints:

- Performance: large images must not lock up the JS thread (current code uses chunked conversion + preview).
- Consistency: Viewer, Compare, Quick Look, and thumbnails should converge on the same render rules.
- Avoid large refactors of the scientific processing pipeline unless necessary.

## Goals / Non-Goals

**Goals:**

- Display raster images in true color by default, while preserving the existing scientific stretch + colormap view as an opt-in analysis mode.
- Display scientific RGB cubes as a single composited color image by default.
- Provide a small, explicit render-mode toggle that is only shown when RGB data is available.
- Centralize the “render to RGBA” logic so Viewer/Compare/Thumbnails can share it and remain consistent.
- Maintain responsiveness for large images (preview first, chunked work for heavy conversions).

**Non-Goals:**

- Full multi-channel scientific processing parity (running all scientific nodes independently per channel) in the first iteration.
- Supporting animated playback for formats where the decoder currently produces only a single frame (e.g., animated GIF).
- Replacing or significantly changing the existing import/decoder stack.

## Decisions

### 1) Introduce an explicit render mode for RGB-capable sources

Add a viewer-level render mode:

- `scientific-luminance`: current behavior (derive/display scalar plane via stretch + colormap).
- `true-color`: display RGB (decoded raster RGBA or composited channels) without a colormap.

Rationale: users need both “what the image looks like” (true color) and “analysis view” (stretch/colormap) depending on the file.

Alternative considered: auto-pick a mode with no toggle. Rejected because analysis workflows still benefit from luminance + colormap even for raster/color sources.

### 2) Centralize RGBA rendering behind a shared helper

Create a shared helper (library-level, not React) that takes:

- input: `{ pixels?, rgbChannels?, rgba? }` plus dimensions
- `renderMode`
- render options (stretch/levels/tone controls)

And returns `{ rgbaData, width, height }`.

Planned behavior:

- `scientific-luminance`:
  - Use existing `fitsToRGBA(...)` / `fitsToRGBAChunked(...)` paths (and optionally the processing executor when enabled).
- `true-color`:
  - Prefer decoded `rgba` directly for raster sources (fast path, avoids recomputation).
  - Otherwise render from `rgbChannels` (Float32Array per channel) using a simple, deterministic mapping:
    - shared stretch + levels parameters applied per channel
    - reuse the same tone operators (brightness/contrast/MTF curve) after stretch
  - If RGB inputs are missing, fall back to `scientific-luminance`.

Rationale: removes duplicated ad-hoc conversions, and makes it feasible to keep Compare/Thumbnails aligned with Viewer.

Alternative considered: extend `fitsToRGBA()` to accept channels and/or “rgb colormap”. Rejected to avoid changing existing semantics and to keep call sites explicit.

### 3) Defaulting rules are format-aware but user-overridable

Default render mode:

- Raster formats: default to `true-color`.
- Scientific formats:
  - default to `scientific-luminance` for mono planes
  - default to `true-color` when `rgbChannels` is present (currently derived from 3-plane cubes)

The chosen mode is stored in viewer state and may be persisted in viewer presets (future extension).

Rationale: matches user expectations while keeping a consistent mental model across formats.

### 4) RGB cube “frames” are treated as channels in true-color mode

When `rgbChannels` is present and render mode is `true-color`:

- Viewer SHOULD treat the image as a single frame for navigation purposes (hide/disable frame controls that imply time-series).
- Existing per-channel inspection remains available via histogram channel views and (optionally) an expanded Pixel Inspector.

Rationale: prevents the “3 frames = R/G/B” confusion and avoids presenting misleading UI.

Alternative considered: keep the frame slider but relabel it to “Channel” for 3-plane cubes. This is viable but risks increasing UI complexity; defer unless users ask for explicit channel stepping.

### 5) Processing recipes: keep v1 conservative

In `scientific-luminance` mode, keep existing processing behavior (including editor recipes via `executeProcessingPipeline`).

In `true-color` mode (v1):

- bypass the scientific-node processing pipeline
- apply only rendering-time tone controls that can be expressed per-channel (stretch/levels/tone), and allow optional color-stage nodes later if needed

Rationale: the current pipeline’s scientific stage is defined for a single scalar plane; making it multi-channel would be a bigger architectural change. This keeps scope bounded while still fixing the primary display issues.

## Risks / Trade-offs

- **[Behavior change]** Raster files will look different by default (true color vs luminance/colormap) → Mitigation: provide an explicit mode toggle and keep the prior view available.
- **[Performance]** Compositing RGB channels for large scientific images can be expensive → Mitigation: add preview + chunked conversion for the RGB path, mirroring the existing mono strategy.
- **[Inconsistency with recipes]** True-color mode may not reflect editor recipes that expect a scalar input → Mitigation: disable the toggle when a recipe is active or clearly communicate that recipes apply to luminance mode (decision to be finalized).
- **[Misclassification]** Any 3-plane cube is currently treated as “RGB” → Mitigation: keep behavior consistent with existing `isRgbCube` logic in v1; consider adding stronger heuristics later (header keywords, metadata hints).

## Migration Plan

- No data migrations required.
- Implementation will be feature-flagged via viewer state defaults; rollback is simply reverting the new defaulting logic and rendering helper usage.

## Open Questions

- Should true-color mode be disabled automatically when an editor recipe is active, or should recipes be extended to support RGB inputs?
- Do we need an explicit “channel normalization policy” (per-channel vs shared luminance extent) for consistent results across sources?
- Should Pixel Inspector display RGB triplets in true-color mode (and how to format them)?

