## Context

The FITS viewer exposes multiple stretch modes (`linear`, `sqrt`, `log`, `asinh`, `power`, `zscale`, `minmax`, `percentile`) and a levels-style histogram UI (black/white points and a midtone handle). Rendering flows through `useImageProcessing` into the converter pipeline (`fitsToRGBA`), which applies:

- black/white point normalization (with special cases for `zscale` and `percentile`)
- a non-linear stretch function (`sqrt`, `log`, `asinh`, etc.)
- gamma correction (driven by the histogram midtone control)
- output levels and a post-tone stage (brightness/contrast + MTF + curve preset)

Current gaps that impact usability and reproducibility:

- `power` stretch is effectively hard-coded and behaves like `sqrt` (no configurable exponent).
- `asinh` uses a fixed softening/strength value; the UI cannot tune it.
- `percentile` and `zscale` operate with fixed internal parameters (1/99 percentiles; default zscale contrast/sampling), limiting control over clipping behavior.
- Auto Stretch computes a recommended `midtone` (`computeAutoStretch`) but the viewer currently ignores it, so “auto” often requires manual follow-up.

This change should improve the stretch experience without introducing breaking changes, and should keep Viewer/Compare/Convert outputs consistent by threading the same render options through the same pipeline.

## Goals / Non-Goals

**Goals:**

- Add parameter support for stretch modes where fixed constants are currently the limiting factor (Asinh/Power/Percentile/ZScale).
- Ensure the selected stretch parameters are applied consistently in Viewer, Compare, and Convert/Export (including presets).
- Improve Auto Stretch by applying the computed midtone (via the existing midtone/gamma control path) in addition to black/white points.
- Keep backwards compatibility for persisted settings and saved presets by making new fields optional and defaulting safely.
- Expand unit tests to cover parameterized stretch behavior and auto-stretch application.

**Non-Goals:**

- Adding brand new stretch algorithms beyond what already exists in the codebase (for example, GHS/adaptive stretch exposure in the UI).
- Redesigning the histogram UI or switching the entire processing pipeline to a GPU shader architecture.
- Changing FITS parsing/stacking behavior or file formats.

## Decisions

### 1) Introduce a typed `StretchParams` object and thread it through render options

Add a new type in `src/lib/fits/types.ts`, for example:

- `StretchParams` (optional fields): `asinhSoftening`, `powerExponent`, `percentileLow`, `percentileHigh`, `zscaleContrast` (optionally `zscaleSamples` later).

Thread this object through:

- viewer adjustments/presets (`ViewerAdjustments` / `ViewerPreset.adjustments`)
- conversion options (`ConvertOptions`)
- render options used by `useImageProcessing` and `executeProcessingPipeline`

Rationale:

- Keeps parameter expansion extensible without exploding the top-level option surface area.
- Allows persistence and preset round-tripping without special-case glue.

Alternative considered:

- Separate per-stretch fields in every store (more boilerplate, easier to forget to persist/thread).

### 2) Parameterize stretch functions and black/white range resolution in the converter pipeline

Update `stretchAlgorithms` to accept `StretchParams`:

- `getStretchFn(stretch, params)` uses:
  - Asinh: `params.asinhSoftening` (default matches existing behavior)
  - Power: `params.powerExponent` (default matches current behavior but no longer duplicates `sqrt`)
- `resolveBlackWhitePoints(pixels, stretch, ..., params)` uses:
  - Percentile: `params.percentileLow/high` (defaults: 1 and 99)
  - ZScale: `params.zscaleContrast` (default: 0.25; other zscale args remain default for now)

Rationale:

- The converter (`fitsToRGBA`) is the common path for Viewer and export; making it the “single source of truth” avoids drift.
- Existing pixel-math caches already key by parameter set; keeping parameters explicit makes caching safe and predictable.

Alternative considered:

- Apply parameterization only in Viewer, leaving Convert/Export fixed. Rejected due to inconsistent outputs.

### 3) Contextual UI controls for stretch parameters

Add stretch-parameter controls that appear only when the corresponding stretch mode is selected:

- `asinh`: softening slider (example range 1..100)
- `power`: exponent slider (example range 0.1..3.0)
- `percentile`: low/high percentile sliders (0..100, enforce `low < high`)
- `zscale`: contrast slider (example range 0.05..1.0)

Apply these controls in:

- Viewer controls panel (where stretch chips already exist)
- Convert/Export processing section (so exports can match viewer intent)

Rationale:

- Keeps the UI compact while making the stretch modes “complete” when selected.

Alternative considered:

- A single “Advanced” screen for all parameters. Rejected for discoverability and because parameters are stretch-specific.

### 4) Auto Stretch applies the computed midtone through the existing midtone/gamma pathway

Update the Auto Stretch handler to:

- use `{ blackPoint, whitePoint, midtone } = computeAutoStretch(pixels)`
- set black/white as before
- set midtone via the same handler used by the histogram midtone control (so `gamma` stays consistent with `midtone`)

Rationale:

- Directly addresses the current “computed but unused” midtone value.
- Keeps the histogram UI in sync (midtone handle moves) and requires minimal conceptual changes for users.

Alternative considered:

- Applying the computed midtone to the separate `mtfMidtone` control. Rejected for now because it would not move the histogram midtone handle and would be less discoverable in the existing UI.

## Risks / Trade-offs

- [More settings complexity] → Show parameter controls only when relevant, choose conservative defaults that replicate current behavior.
- [Persistence and backwards compatibility] → Keep new fields optional, merge with defaults on load, and ensure older saved presets/options continue to work without migration.
- [Testing surface grows] → Add focused unit tests at the algorithm and converter layers; UI tests only where behavior is user-visible and stable.

## Migration Plan

- No explicit migration step is required.
- New fields default to the current hard-coded behavior when missing.
- Saved viewer presets and convert presets without `stretchParams` continue to load by merging against new defaults.

## Open Questions

- Should Auto Stretch always switch to `asinh` (current behavior) or preserve the user-selected stretch mode?
- Do we want to expose advanced ZScale controls (sample count, rejection parameters), or keep only contrast for now?

