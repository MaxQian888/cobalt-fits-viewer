# Stacking Module Architecture

## 1. Identity

- **What it is:** Astronomical image stacking pipeline with calibration, star-based alignment, quality evaluation, and multiple combination algorithms.
- **Purpose:** Combines multiple FITS frames into a single higher-SNR image while supporting dark/flat/bias calibration and sub-pixel alignment.

## 2. Core Components

### Calibration

- `src/lib/stacking/calibration.ts`
  - `calibrateFrame(frame, masters)` — Applies dark subtraction, flat division, and bias correction.
  - `createMasterDark(darks)` / `createMasterFlat(flats)` — Generates master calibration frames.

### Star Detection

- `src/lib/stacking/starDetection.ts`
  - `detectStars(image, profile)` — Identifies stars with 4 profile presets: `legacy`, `fast`, `balanced`, `accurate`.

### Alignment

- `src/lib/stacking/alignment.ts`
  - `alignFrame(reference, target, mode)` — Registers frames using detected stars.
  - `computeTranslation(...)` — Shift-only alignment for drifted mounts.
  - `computeFullAlignment(...)` — Full affine transformation (rotation, scale, translation).

### Quality Evaluation

- `src/lib/stacking/frameQuality.ts`
  - `evaluateFrameQuality(frame)` — Analyzes background noise, SNR, star count, FWHM, and roundness.
  - `qualityToWeights(scores)` — Converts quality scores to stacking weights.

### Stacking Algorithms

- `src/lib/utils/pixelMath.ts`
  - `stackAverage(frames)` — Simple mean (good for SNR).
  - `stackMedian(frames)` — Rejects outliers naturally.
  - `stackSigmaClip(frames, sigma)` — Rejects pixels beyond N sigma (recommended).
  - `stackMin(frames)` / `stackMax(frames)` — For starless / brightest object stacks.
  - `stackWinsorized(frames)` — Robust outlier rejection.
  - `stackWeighted(frames, weights)` — Quality-weighted combination.

### Drizzle

- `src/lib/stacking/drizzle.ts`
  - `drizzleIntegrate(frames, scale)` — Sub-pixel resolution enhancement.

### Orchestration

- `src/hooks/stacking/useStacking.ts` — High-level hook that coordinates the complete stacking workflow.

## 3. Execution Flow

### Stacking Workflow

1. **Frame selection:** User selects light frames in the Stacking screen.
2. **Calibration (optional):** Master dark/flat/bias frames are applied to each light frame.
3. **Quality evaluation (optional):** Each frame is scored; low-quality frames can be excluded.
4. **Star detection:** Stars are identified in each frame using the selected profile.
5. **Alignment:** Frames are registered to a reference frame using detected star positions.
6. **Stacking:** Pixels are combined using the selected algorithm.
7. **Preview:** Result is rendered in `FitsCanvas` with statistics.
8. **Export:** Final image can be exported as PNG, JPEG, TIFF, or FITS.

## 4. Design Rationale

- **Modular pipeline:** Each stage (calibration, detection, alignment, stacking) is independent and can be skipped or configured.
- **Profile-based detection:** Different detection profiles trade speed for accuracy depending on image characteristics.
- **Quality-aware weighting:** Weighted stacking uses objective metrics rather than subjective frame selection.
- **Sub-pixel drizzle:** Optional drizzle integration recovers resolution lost to undersampling.

## 5. Source of Truth

- **Calibration:** `src/lib/stacking/calibration.ts`
- **Star detection:** `src/lib/stacking/starDetection.ts`
- **Alignment:** `src/lib/stacking/alignment.ts`
- **Quality:** `src/lib/stacking/frameQuality.ts`
- **Stacking math:** `src/lib/utils/pixelMath.ts`
- **Orchestration:** `src/hooks/stacking/useStacking.ts`
- **Tests:** `src/hooks/stacking/__tests__/useStacking.test.ts`

## See Also

- [How to Stack Images](../how-to/stack-images.md) — User guide for the stacking workflow
- [Processing Architecture](processing-architecture.md) — How stacking fits into the broader processing pipeline
- [Observation Data Models](../reference/observation-data-models.md) — StackingRecipe and related types
