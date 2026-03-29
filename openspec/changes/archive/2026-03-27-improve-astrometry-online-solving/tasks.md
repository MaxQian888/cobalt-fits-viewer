## 1. Job Model

- [x] 1.1 Extend `AstrometryJob` with persisted `sourceType`/`sourceUri` fields and document fallback
      behavior for legacy jobs
- [x] 1.2 Update job creation (`submitFile`, `submitImage`, `submitUrl`, `submitBatch`) to populate
      source fields for all new jobs
- [x] 1.3 Add runtime guards for persisted/backup jobs missing source fields (fail explicitly when a
      job has no executable source)

## 2. Scheduler & Dispatch

- [x] 2.1 Replace `queueRef`-driven dispatch with an idempotent `dispatchPendingJobs()` that selects
      FIFO `pending` jobs (by `createdAt`) and respects `maxConcurrent`
- [x] 2.2 Dispatch pending work on hook mount and when the API key becomes configured, so persisted
      `pending` jobs run after app restart
- [x] 2.3 Prevent double-dispatch by updating `pending -> uploading` synchronously before calling
      `solveFile`/`solveUrl` and guarding re-entrancy with `processingRef`
- [x] 2.4 Ensure queued URL and local-image (`imageUri`) jobs are dispatched correctly once capacity
      frees

## 3. Retry & Cancellation

- [x] 3.1 Update `retryJob` to support URL/local-image jobs by reusing the original stored source
- [x] 3.2 Ensure `cancelJob`/`cancelAllJobs` cannot result in cancelled jobs being re-dispatched by
      the scheduler

## 4. UI/UX Follow-ups

- [x] 4.1 Improve URL submission filename derivation using `new URL()` parsing and stripping
      query/hash (keep current fallback behavior)
- [x] 4.2 Validate that tab counts and job cards behave correctly with queued URL/local-image jobs,
      including retry behavior

## 5. Tests

- [x] 5.1 Add hook tests proving queued URL/local-image jobs are eventually dispatched when capacity
      becomes available
- [x] 5.2 Add hook test coverage for processing persisted `pending` jobs on mount (post-restart)
- [x] 5.3 Add tests for retry behavior for URL/local-image jobs (and explicit failure when source is
      missing)

## 6. Verification

- [x] 6.1 Run `pnpm typecheck`
- [x] 6.2 Run `pnpm test`
- [x] 6.3 Run `pnpm lint`
