## Why

The current Astrometry (Plate Solve) flow is not reliably “online parse capable” under real usage:
queued jobs can stall (especially URL/local-image submissions), and `pending` work can be lost across
app restarts because scheduling state lives only in memory. This makes batch solving brittle and
confusing.

## What Changes

- Persist each job’s **source** (FITS file, local image URI, remote URL) so any job can be queued,
  scheduled, retried, and resumed.
- Replace the in-memory queue with a small scheduler that derives runnable jobs from persisted job
  state and continuously fills available concurrency slots up to `maxConcurrent`.
- Resume **all** `pending` jobs on app launch (and re-queue interrupted `uploading/submitted/solving`
  jobs), then continue processing automatically.
- Extend retry/cancel behavior to work consistently for URL and local-image submissions (not only
  FITS file jobs).
- Add test coverage for scheduling, resume, and multi-source job handling.

## Capabilities

### New Capabilities

- `astrometry-online-solving`: Reliable, persistent multi-source plate solving job execution
  (queueing, scheduling, resume, retry).

### Modified Capabilities

<!-- None -->

## Impact

- Job model: `src/lib/astrometry/types.ts`
- Scheduling/resume: `src/hooks/astrometry/useAstrometry.ts`
- UI affordances: `src/app/astrometry/index.tsx`, `src/components/astrometry/*`
- Store selectors/state: `src/stores/processing/useAstrometryStore.ts`
- Tests: `src/hooks/astrometry/__tests__/*`, `src/lib/astrometry/__tests__/*`
- Backup/restore includes astrometry jobs; additions must remain backwards-compatible.

