# astrometry-online-solving Specification

## Purpose
Define persistent multi-source astrometry job scheduling so URL, local-image, and FITS solve requests can queue, resume, retry, and continue across app restarts.
## Requirements
### Requirement: Plate solving jobs record an executable source

The system SHALL persist sufficient information for each plate solving job to be executed and retried
without additional user input, across FITS file, local image URI, and remote URL sources.

#### Scenario: FITS file submission captures file source

- **WHEN** a user submits an imported FITS file for plate solving
- **THEN** the created job stores the associated `fileId` and can be executed using that file

#### Scenario: URL submission captures URL source

- **WHEN** a user submits an HTTP(S) image URL for plate solving
- **THEN** the created job stores that URL and can be executed without downloading it locally

#### Scenario: Local image URI submission captures URI source

- **WHEN** a user submits a local image URI for plate solving
- **THEN** the created job stores that URI and can be executed without requiring a `fileId`

### Requirement: Queued jobs are dispatched automatically

The system SHALL automatically dispatch `pending` jobs when concurrency capacity exists and MUST
continue dispatching until either no `pending` jobs remain or the active job count reaches the
configured `maxConcurrent`.

#### Scenario: Next pending job starts after a job completes

- **WHEN** `maxConcurrent` is 1, one job completes (success/failure/cancelled), and another job
  remains `pending`
- **THEN** the system starts the next `pending` job without additional user interaction

#### Scenario: Concurrency ceiling is respected while dispatching

- **WHEN** more jobs are `pending` than the configured `maxConcurrent`
- **THEN** the number of simultaneously active jobs never exceeds `maxConcurrent`

### Requirement: Queue dispatch works for non-FITS sources

The system MUST dispatch queued jobs regardless of source type (FITS file, local image URI, remote
URL).

#### Scenario: URL job queued behind active work is eventually started

- **WHEN** a URL job is created while the system is at its concurrency limit and the job remains
  `pending`
- **THEN** once capacity becomes available the system starts that URL job using its stored URL

### Requirement: Pending work survives app restart

The system SHALL resume processing on app launch and MUST not require re-submission for jobs already
in the job list.

#### Scenario: Pending jobs are processed after app relaunch

- **WHEN** the app starts and there are jobs with status `pending`
- **THEN** the system begins dispatching those jobs automatically (subject to `maxConcurrent`)

#### Scenario: In-flight jobs are re-queued after app relaunch

- **WHEN** the app starts and there are jobs with status `uploading`, `submitted`, or `solving`
- **THEN** the system resets those jobs to `pending` and resumes processing them

### Requirement: Retry reuses the original source

The system SHALL allow retrying failed jobs and MUST re-run the same job source (file/uri/url).

#### Scenario: Retrying a failed URL job re-submits by URL

- **WHEN** a user retries a failed job whose source is a URL
- **THEN** the system submits the job again using the stored URL

#### Scenario: Retrying a failed FITS job re-submits the associated file

- **WHEN** a user retries a failed job whose source is a FITS file
- **THEN** the system submits the job again using the stored `fileId`'s current file path
