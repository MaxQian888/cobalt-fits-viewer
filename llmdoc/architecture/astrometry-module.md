# Astrometry Module Architecture

## 1. Identity

- **What it is:** Plate solving integration with Astrometry.net (nova.astrometry.net) for celestial coordinate calibration and WCS header export.
- **Purpose:** Determines the precise sky position of FITS images by matching star patterns against reference catalogs, enabling coordinate grid overlays and target synchronization.

## 2. Core Components

### API Client

- `src/lib/astrometry/astrometryClient.ts`
  - `login(apiKey)` — Authenticates with Astrometry.net API.
  - `uploadFile(file)` — Uploads FITS file for plate solving.
  - `getJobStatus(jobId)` — Polls for job completion.
  - Handles exponential backoff for status polling.

### Service Layer

- `src/lib/astrometry/astrometryService.ts`
  - `solveFile(file)` / `solveUrl(url)` — Orchestrates the complete plate solving workflow.
  - Manages job lifecycle: upload → poll → fetch results.

### WCS Export

- `src/lib/astrometry/wcsExport.ts`
  - `generateWCSKeywords(calibration)` — Generates WCS header keywords from calibration data.
  - `writeWCSToFitsHeader(file, keywords)` — Writes WCS keywords directly to FITS file headers.

### Coordinate Projection

- `src/lib/astrometry/wcsProjection.ts`
  - `pixelToRaDec(x, y, calibration)` — Converts pixel coordinates to RA/Dec using TAN gnomonic projection.
  - `raDecToPixel(ra, dec, calibration)` — Converts RA/Dec to pixel coordinates.

### Grid Overlay

- `src/lib/astrometry/coordinateGrid.ts`
  - `generateGridLines(calibration, bounds)` — Generates RA/Dec grid lines for overlay rendering.

### Target Sync

- `src/lib/astrometry/syncToTarget.ts`
  - `createTargetFromResult(result)` — Creates a new target from astrometry calibration.
  - `findMatchingTarget(result)` — Links calibration to an existing target.

### Store & Hooks

- `src/stores/processing/useAstrometryStore.ts` — Zustand store for astrometry jobs.
- `src/hooks/astrometry/useAstrometry.ts` — Hook for plate solving operations.
- `src/hooks/astrometry/useAutoSolve.ts` — Automatic plate solving for newly imported images.

## 3. Execution Flow

### Plate Solving Flow

1. **Submission:** User selects a FITS file in the Astrometry screen.
2. **Upload:** `astrometryClient` uploads the file to nova.astrometry.net.
3. **Job creation:** Astrometry.net returns a job ID.
4. **Polling:** `astrometryService` polls `getJobStatus` with exponential backoff.
5. **Result fetch:** On success, calibration data (RA, Dec, pixscale, orientation) is retrieved.
6. **WCS export (optional):** User can write WCS keywords back to the FITS header.
7. **Target sync (optional):** Calibration can be synced to the target management system.

### Auto-Solve Flow

1. **Import trigger:** New FITS file is imported.
2. **Auto-detect:** `useAutoSolve` checks if the file lacks WCS data.
3. **Background solve:** Plate solving is initiated automatically.
4. **Silent update:** On success, calibration is stored and target is updated.

## 4. Design Rationale

- **Cloud-based solving:** Astrometry.net provides robust solving without bundling large star catalogs.
- **Exponential backoff:** Prevents API rate limiting while minimizing solve latency.
- **WCS persistence:** Writing calibration back to FITS headers ensures compatibility with other astrophotography software.
- **Target sync:** Closing the loop between plate solving and target management keeps coordinates accurate.

## 5. Source of Truth

- **Client:** `src/lib/astrometry/astrometryClient.ts`
- **Service:** `src/lib/astrometry/astrometryService.ts`
- **WCS export:** `src/lib/astrometry/wcsExport.ts`
- **Projection:** `src/lib/astrometry/wcsProjection.ts`
- **Store:** `src/stores/processing/useAstrometryStore.ts`
- **Types:** `src/lib/astrometry/types.ts` (`AstrometryJob`, `AstrometryCalibration`)
- **API:** <https://nova.astrometry.net>

## See Also

- [Processing Architecture](processing-architecture.md) — How astrometry fits into the broader processing pipeline
- [Target Management](target-management.md) — Syncing calibration results to targets
- [Observation Data Models](../reference/observation-data-models.md) — AstrometryJob and AstrometryCalibration types
