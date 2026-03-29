## Why

The app already exposes multiple stretch modes (Linear, Log, Sqrt, Asinh, ZScale, Percentile, etc.), but parts of the stretch pipeline are incomplete or inconsistent: `power` currently behaves like `sqrt`, `asinh` uses a fixed internal softening value, Percentile/ZScale use hard-coded parameters, and Auto Stretch computes a recommended midtone but the viewer does not apply it. This limits users' ability to reliably reveal faint details and makes results harder to reproduce across Viewer, Compare, and Convert/Export.

## What Changes

- Add configurable parameters for stretch modes where a single hard-coded value is currently limiting results:
  - Asinh: configurable “softening/strength”
  - Power: configurable exponent
  - Percentile: configurable low/high percentiles
  - ZScale: configurable contrast (and optionally sampling parameters)
- Fix `power` stretch so it is not a duplicate of `sqrt` and actually uses the exponent parameter.
- Improve Auto Stretch to apply the computed midtone (and keep black/white points), producing more usable first-pass renders for typical astro images.
- Persist stretch parameters so the same stretch settings apply consistently in:
  - FITS viewer rendering
  - Compare view
  - Convert/Export rendering and presets
- Extend test coverage for parameterized stretch behavior and Auto Stretch integration.

## Capabilities

### New Capabilities

- `image-stretch-controls`: Parameterized stretch modes (Asinh/Power/Percentile/ZScale), improved Auto Stretch midtone application, and consistent persistence/application across Viewer and Convert/Export.

### Modified Capabilities

<!-- None. -->

## Impact

- Viewer UI and state:
  - Add new stretch-parameter state alongside existing `stretch`, `blackPoint`, `whitePoint`, `gamma/midtone`, etc.
  - Update stretch-related controls to surface parameters contextually per stretch mode.
- Conversion and processing pipeline:
  - Extend render options to carry stretch parameters through `formatConverter` / processing executor.
  - Update `stretchAlgorithms` and black/white range resolution to respect configurable parameters.
- Settings and presets:
  - Add defaults for new parameters in Settings (and include them in Convert presets where applicable).
- i18n:
  - New labels/help text for stretch parameters in `en` and `zh`.
- Tests:
  - Add/adjust unit tests for `stretchAlgorithms`, `formatConverter`, and relevant stores/hooks where behavior is user-visible.

