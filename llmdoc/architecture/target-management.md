# Target Management Architecture

## 1. Identity

- **What it is:** Observation target tracking system with automatic detection from FITS headers, exposure statistics, and coordinate handling.
- **Purpose:** Helps astronomers organize their imaging objectives, track progress per filter, and maintain a catalog of celestial objects.

## 2. Core Components

### Target Operations

- `src/lib/targets/targetManager.ts`
  - `extractTargetName(header)` — Extracts target name from FITS `OBJECT` header.
  - `autoDetectTarget(file)` — Creates or links targets automatically from imported files.
  - `createTarget(data)` — Manual target creation.
  - `guessTargetType(name)` — Classifies object type from naming patterns (Messier, NGC/IC, Sharpless, planets, etc.).

### Target Matching

- `src/lib/targets/targetMatcher.ts`
  - `matchTargetByName(name)` — Matches targets by primary name or alias.
  - `mergeTargets(source, target)` — Merges duplicate targets.
  - 80+ built-in aliases for common objects.

### Exposure Statistics

- `src/lib/targets/exposureStats.ts`
  - `calculateExposureStats(target, files)` — Computes total exposure time per filter.
  - `calculateCompletionRate(target)` — Compares acquired exposure to planned goals.

### Coordinates

- `src/lib/targets/coordinates.ts`
  - `parseRA(input)` / `parseDec(input)` — Parses RA/Dec in multiple formats (hms, dms, decimal).
  - `formatRA(ra)` / `formatDec(dec)` — Formats coordinates for display.

### Target Integrity

- `src/lib/targets/targetIntegrity.ts`
  - `reconcileAllStores()` — Ensures target/file/session references remain consistent.

### Store & Hooks

- `src/stores/observation/useTargetStore.ts` — Zustand store with MMKV persistence.
- `src/stores/observation/useTargetGroupStore.ts` — Target group/categorization store.
- `src/hooks/targets/useTargets.ts` — High-level hook combining store and auto-detection.
- `src/hooks/targets/useTargetSearch.ts` — Target search with alias support.
- `src/hooks/targets/useTargetStatistics.ts` — Exposure statistics hook.

## 3. Execution Flow

### Auto-Detection Flow

1. **File import:** User imports FITS files.
2. **Header scan:** `autoDetectTarget` extracts `OBJECT` from each file's header.
3. **Matching:** `targetMatcher` checks for existing targets by name or alias.
4. **Type guessing:** `guessTargetType` classifies the object (galaxy, nebula, cluster, etc.).
5. **Creation/linking:** New targets are created; existing files are linked.
6. **Stats update:** Exposure statistics are recalculated for affected targets.

### Exposure Tracking Flow

1. **Plan definition:** User sets planned filters and exposure goals for a target.
2. **Acquisition:** New FITS files are linked to the target via `targetId`.
3. **Stats calculation:** `calculateExposureStats` sums exposure time per filter.
4. **Progress display:** `ExposureProgress` component shows completion bars per filter.

## 4. Design Rationale

- **Auto-detection:** Eliminates manual data entry by reading standard FITS headers.
- **Alias system:** 80+ built-in aliases handle common naming variations (e.g., "M31" = "Andromeda Galaxy").
- **Bidirectional linking:** Targets reference files via `imageIds`; files reference targets via `targetId`.
- **Exposure planning:** Planned vs. acquired exposure tracking helps astronomers know when they have enough data.

## 5. Source of Truth

- **Target manager:** `src/lib/targets/targetManager.ts`
- **Matcher:** `src/lib/targets/targetMatcher.ts`
- **Stats:** `src/lib/targets/exposureStats.ts`
- **Coordinates:** `src/lib/targets/coordinates.ts`
- **Store:** `src/stores/observation/useTargetStore.ts`
- **Types:** `src/lib/fits/types.ts` (`Target`, `TargetType`, `TargetStatus`)

## See Also

- [How to Manage Observations](../guides/manage-observations.md) — User guide for targets and sessions
- [Processing Architecture](processing-architecture.md) — Target management in the broader processing pipeline
- [Observation Data Models](../reference/observation-data-models.md) — Target type definitions
