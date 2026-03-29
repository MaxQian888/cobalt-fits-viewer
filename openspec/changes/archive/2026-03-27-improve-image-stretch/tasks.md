## 1. Types And Defaults

- [x] 1.1 Add `StretchParams` type (and defaults) in `src/lib/fits/types.ts`
- [x] 1.2 Extend `ConvertOptions` to carry optional `stretchParams` and update default convert presets to include defaults
- [x] 1.3 Extend `ViewerAdjustments` / `ViewerPreset.adjustments` to include `stretchParams` and keep backward-compatible merging for older presets

## 2. Converter And Processing Pipeline

- [x] 2.1 Update `getStretchFn` to accept `StretchParams` and implement `asinhSoftening` and `powerExponent`
- [x] 2.2 Update `resolveBlackWhitePoints` to accept `StretchParams` and use `percentileLow/high` and `zscaleContrast`
- [x] 2.3 Thread `stretchParams` through `formatConverter` render options (`fitsToRGBA`, chunked path) and the processing executor render options
- [x] 2.4 Update histogram input-range computations to use the same effective parameters for `percentile` and `zscale`

## 3. State Management

- [x] 3.1 Add stretch-parameter state and setters to `useViewerStore` (and include them in `resetLevels`, `initFromSettings`, and `resetViewerState`)
- [x] 3.2 Add persisted defaults for stretch parameters in `useSettingsStore` (including safe defaults matching current behavior)
- [x] 3.3 Extend `useConverterStore` defaults and preset application to include `stretchParams`

## 4. UI Controls And Wiring

- [x] 4.1 Add contextual stretch-parameter controls to `ViewerControls` for `asinh`, `power`, `percentile`, and `zscale`
- [x] 4.2 Wire viewer rendering (`useImageProcessing` usage) to pass `stretchParams` end-to-end so changes immediately affect output
- [x] 4.3 Add stretch-parameter controls to the Convert screen and ensure exports use the configured parameters
- [x] 4.4 Ensure Compare view carries and applies `stretchParams` in its per-side adjustments and any viewer preset save/restore paths it uses

## 5. Auto Stretch Behavior

- [x] 5.1 Update Auto Stretch handlers to apply `computeAutoStretch(...).midtone` (and keep `midtone` and `gamma` consistent via the existing midtone handler)
- [x] 5.2 Clamp/normalize Auto Stretch outputs to avoid invalid state (NaN, infinities, `blackPoint >= whitePoint`, `midtone` out of range)

## 6. i18n, Tests, And Verification

- [x] 6.1 Add i18n strings for stretch parameters (labels and any helper text) in `src/i18n/locales/en.ts` and `src/i18n/locales/zh.ts`
- [x] 6.2 Add/update unit tests for parameterized stretch functions (`asinhSoftening`, `powerExponent`)
- [x] 6.3 Add/update tests verifying percentile/zscale parameter plumbing affects effective black/white range resolution and histogram input-range selection
- [x] 6.4 Add/update tests for viewer preset save/restore including `stretchParams` (and backward compatibility for older presets)
- [ ] 6.5 Run and fix: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`
