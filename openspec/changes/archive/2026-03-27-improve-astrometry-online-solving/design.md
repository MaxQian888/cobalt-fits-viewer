## Context

The app already supports Astrometry.net plate solving with:

- A persisted job list (`useAstrometryStore`) and UI (`/astrometry`) to submit FITS files and image
  URLs.
- A network service layer (`lib/astrometry/astrometryService.ts`) that runs a solve flow and reports
  status updates.

Current gaps that make "online parsing" unreliable in practice:

- Queue state is kept in-memory (`queueRef`) inside `useAstrometry`, so queued work does not survive
  app restarts and can stall if no further user action occurs.
- Queue dispatch logic only handles jobs with `fileId`; URL/local-image jobs that end up queued will
  never be dispatched.
- There is no reliable trigger to process the queue after an active job completes, so batches can
  stop once `maxConcurrent` is reached.

Constraints:

- Jobs are persisted and also included in backup/restore manifests, so the job schema must remain
  backwards-compatible.
- `maxConcurrent` should remain the single concurrency control knob.

## Goals / Non-Goals

**Goals:**

- Make `pending` jobs reliably execute for all submission sources (FITS file, local URI, remote URL).
- Ensure queued work survives app restarts by deriving scheduling from persisted job state.
- Ensure retry works for failed URL/local-image jobs, not only FITS jobs.
- Avoid duplicate dispatch (same pending job started multiple times).

**Non-Goals:**

- Changing the Astrometry.net solve protocol or adding new solver providers.
- Adding advanced per-job solve hints UI (RA/Dec, radius, parity, etc).
- Solving web CORS limitations (if any) beyond current behavior.
- Upload performance rework beyond what is required for reliability.

## Decisions

1. **Persist an explicit job source.**
   Add optional fields to `AstrometryJob` to capture how the job should be executed:
   `sourceType` (e.g. `fits`, `imageUri`, `url`) and `sourceUri` for non-FITS sources.
   Backwards compatibility: existing persisted jobs with `fileId` and no `sourceType` are treated as
   `fits` jobs.

2. **Treat `pending` as the queue.**
   Remove reliance on the in-memory `queueRef` for correctness. Any job with `status: "pending"` is
   considered queued and eligible for dispatch.

3. **Centralize an idempotent scheduler in `useAstrometry`.**
   Implement a `dispatchPendingJobs()` function that:
   - Exits early if no API key is configured (keep jobs `pending` until configured).
   - Computes active count from statuses (`uploading/submitted/solving`) and/or
     `astrometryService.getActiveJobCount()`.
   - Selects the next runnable `pending` jobs in FIFO order (by `createdAt`) and starts them until
     `maxConcurrent` is reached.
   - Immediately updates a job from `pending` to `uploading` before calling the service to prevent
     double-dispatch during rapid re-renders.

4. **Trigger scheduling from durable events only.**
   Schedule work on:
   - Hook mount (to pick up persisted `pending` jobs).
   - Job creation and retry (after setting `pending`).
   - Terminal status transitions (success/failure/cancelled) to fill freed capacity.
   Avoid triggering scheduling on every progress update to reduce churn.

5. **Retry reuses the original source.**
   Retrying a failed job resets status/result fields and re-runs using:
   - FITS source: resolve `fileId -> filepath` and call `solveFile`.
   - `imageUri`: call `solveFile(job.sourceUri)`.
   - `url`: call `solveUrl(job.sourceUri)`.
   If the source cannot be resolved (missing fields, missing file), mark the job as `failure` with a
   clear error message.

## Risks / Trade-offs

- **[Risk] Duplicate job dispatch due to re-entrancy** -> **Mitigation**: set `uploading` status
  synchronously before starting the async solve flow; guard scheduler with `processingRef`.
- **[Risk] Persisted jobs from older versions lack new fields** -> **Mitigation**: keep new fields
  optional with fallbacks; fail explicitly only when no executable source exists.
- **[Risk] Scheduler doesn't run when API key is missing** -> **Mitigation**: leave jobs `pending`
  and re-trigger scheduling when the API key becomes configured.

## Migration Plan

- No explicit migration step is required if new job source fields are optional.
- On first run after update, the scheduler treats existing `fileId` jobs as FITS-sourced jobs.
- If any persisted job has neither `fileId` nor a `sourceUri`, mark it as `failure` with a
  "Missing job source" error to avoid silent stalls.

## Open Questions

- Should queued (`pending`) jobs be individually removable/cancellable from the UI, or is reliable
  automatic dispatch sufficient for now?

