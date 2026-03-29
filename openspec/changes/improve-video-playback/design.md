## Context

The app already includes a Media Workspace video detail screen (`/video/[id]`) backed by `expo-video` (`useVideoPlayer` + `VideoView`) and a custom control surface (`VideoPlayerCard`, `useVideoPlayerState`). It also includes an FFmpeg-based processing pipeline (`useVideoProcessing`) with a task queue UI.

Current gaps that motivate this change:

- Playback failures end in a retry-only error overlay. For unsupported codec/container combinations, retry is not a real recovery path.
- Web keyboard shortcuts exist, but fullscreen is wired to a screen-level callback that cannot call `VideoView.enterFullscreen()`, so `F` is effectively a no-op.
- Resume playback persists position only on unmount, so progress can be lost on background termination or abrupt navigation.
- Compatibility metadata (what is supported and how to fix it) is not surfaced clearly when playback fails.

Constraints:

- Must work across iOS/Android/Web with `expo-video`.
- Must reuse existing FFmpeg task infrastructure rather than introducing a new processing subsystem.

## Goals / Non-Goals

**Goals:**

- Provide an actionable recovery path for playback failures: create a compatible derived copy and open it.
- Make web keyboard fullscreen (`F`) actually enter fullscreen using the same mechanism as the UI control.
- Improve resume playback robustness by persisting progress with bounded frequency and restoring deterministically.
- Avoid duplicate compatibility conversions for the same source (dedupe in-flight/pending work).

**Non-Goals:**

- Replacing `expo-video` or building a custom decoder/renderer.
- Guaranteeing that every exotic format is playable without conversion.
- Adding a full non-destructive editor workflow beyond the existing processing operations.

## Decisions

### 1. Integrate compatibility recovery into the player error state

- Decision: Extend the player error overlay to offer “Create compatible copy” (and “Open compatible copy” when available) in addition to “Retry”.
- Rationale: The user’s intent at failure time is to get to a playable result with minimal navigation; the error overlay is the shortest path.
- Alternative considered: Only expose conversion via the Processing sheet. Rejected because it’s discoverability-poor and requires extra steps when the user is already blocked.

### 2. Centralize compatibility-task creation in the video processing layer

- Decision: Add a dedicated helper (for example `enqueueCompatibilityTranscode(sourceFile)`) in `useVideoProcessing` (or a small `src/lib/video/compatibility.ts`) that:
  - Builds a “compatibility” transcode request (MP4 + H.264/AAC + faststart).
  - Deduplicates against existing pending/running tasks for the same source.
  - Returns the existing task when already in-flight.
- Rationale: Request construction and dedupe rules are cross-cutting and should not be reimplemented in multiple UI entry points (error overlay, future quick actions).
- Alternative considered: Construct requests in the screen component and rely on the task queue to tolerate duplicates. Rejected because it wastes compute and creates confusing UX.

### 3. Detect unplayable sources using both runtime error and “no supported track” signals

- Decision: Surface compatibility recovery when either:
  - The player transitions to `status=error`, or
  - The source loads but contains no supported video track (based on `availableVideoTracks[].isSupported` where available).
- Rationale: Some platforms report unsupported formats only after an attempted play; others can signal unsupported tracks at load time. Using both avoids false negatives.
- Alternative considered: Rely only on `status=error`. Rejected because it delays recovery and may not fire consistently across platforms.

### 4. Fix keyboard fullscreen by exposing an imperative fullscreen API from the player card

- Decision: Make `VideoPlayerCard` expose a stable imperative handler to enter fullscreen (and optionally PiP), so the screen-level keyboard handler can call the same logic as the button.
  - Implementation option: `forwardRef` + `useImperativeHandle` to expose `enterFullscreen()` that internally calls the `VideoView` ref.
- Rationale: Fullscreen is a `VideoView` capability, not a `VideoPlayer` capability; the screen needs a safe way to invoke it without duplicating UI internals.
- Alternative considered: Move keyboard binding into `VideoPlayerCard`. Rejected because keyboard shortcuts are a screen-level concern (route/page scope) and should remain in `useVideoKeyboard`.

### 5. Persist resume position with throttling instead of “only on unmount”

- Decision: When resume playback is enabled, persist `lastPlaybackPositionMs`:
  - On an interval while playing (throttled, e.g., every 3-5 seconds), and
  - On unmount/background exit as a final write.
- Rationale: This reduces progress loss without introducing excessive store writes.
- Alternative considered: Write on every `timeUpdate`. Rejected due to high write frequency and unnecessary store churn.

## Risks / Trade-offs

- [Risk] Compatibility transcode increases disk usage and may fail on low storage
  → Mitigation: Reuse existing disk-space checks (`checkDiskSpaceForTask`) and provide clear error feedback.

- [Risk] Platform differences in `expo-video` support signals (track support vs. runtime errors)
  → Mitigation: Combine multiple signals and keep the UI resilient (best-effort detection, user can still retry).

- [Risk] More frequent resume writes could affect performance on very large libraries
  → Mitigation: Throttle updates and only write when the position has advanced meaningfully since last persisted value.

