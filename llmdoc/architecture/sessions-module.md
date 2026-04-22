# Sessions Module Architecture

## 1. Identity

- **What it is:** Observation session detection, logging, and calendar integration system.
- **Purpose:** Automatically tracks when and where observations occurred by grouping FITS files by time and extracting metadata from headers.

## 2. Core Components

### Session Detection

- `src/lib/sessions/sessionDetector.ts`
  - `detectSessions(files, gapMinutes)` — Groups FITS files by `dateObs` timestamp using configurable time gaps (default 120 minutes).
  - `generateLogEntries(session)` — Creates observation log entries from individual file headers.

### Session Linking

- `src/lib/sessions/sessionLinking.ts`
  - `deriveSessionMetadataFromFiles(files)` — Extracts targets, equipment, and location from linked FITS files.
  - `buildMissingLogEntries(session)` — Generates log entries for files added after session creation.

### Session Reconciliation

- `src/lib/sessions/sessionReconciliation.ts` — Synchronizes session data with file graph changes (file deletion, target reassignment).

### Statistics

- `src/lib/sessions/statsCalculator.ts`
  - `calculateObservationStats(sessions)` — Computes total time, session count, image count.
  - `getMonthlyTrend(sessions)` — Returns monthly observation activity data.

### Store & Hooks

- `src/stores/observation/useSessionStore.ts` — Zustand store with MMKV persistence; supports live session recording.
- `src/hooks/sessions/useSessions.ts` — Main hook for session CRUD and auto-detection.
- `src/hooks/sessions/useLocation.ts` — Location tracking for session tagging.

## 3. Execution Flow

### Auto-Detection Flow

1. **Trigger:** User imports new FITS files or manually triggers a scan.
2. **Sorting:** Files are sorted by `dateObs` timestamp.
3. **Grouping:** Files within `gapMinutes` of each other are grouped into a session.
4. **Metadata extraction:** `deriveSessionMetadataFromFiles` reads equipment and location from headers.
5. **Creation:** An `ObservationSession` is created with derived metadata.
6. **Linking:** `FitsMetadata.sessionId` is updated for all grouped files.

### Live Session Flow

1. **Start:** User taps "Start Live Session" in the Sessions tab.
2. **Recording:** Notes, draft targets, and equipment can be added during observation.
3. **Pause/Resume:** Session can be paused and resumed as needed.
4. **End:** User taps "End Session"; all metadata is saved.
5. **Linking:** FITS files imported during the session window are auto-linked.

## 4. Design Rationale

- **Time-gap grouping:** Configurable gap threshold accommodates both short planetary sessions and long deep-sky imaging runs.
- **Header-driven metadata:** Equipment and location are derived from FITS headers when available, reducing manual data entry.
- **Bidirectional linking:** Sessions reference files via `imageIds`, and files reference sessions via `sessionId`, enabling navigation in both directions.
- **Live recording:** Supports real-time note-taking during actual observation without requiring pre-planning.

## 5. Source of Truth

- **Detection:** `src/lib/sessions/sessionDetector.ts`
- **Linking:** `src/lib/sessions/sessionLinking.ts`
- **Store:** `src/stores/observation/useSessionStore.ts`
- **Hook:** `src/hooks/sessions/useSessions.ts`
- **Types:** `src/lib/fits/types.ts` (`ObservationSession`, `ObservationPlan`)

## See Also

- [How to Manage Observations](../guides/manage-observations.md) — User guide for sessions and targets
- [Processing Architecture](processing-architecture.md) — Session management in the broader processing pipeline
- [Observation Data Models](../reference/observation-data-models.md) — Session type definitions
