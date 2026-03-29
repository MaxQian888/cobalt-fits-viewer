## 1. Compatibility Recovery

- [ ] 1.1 Add a compatibility transcode helper that builds a `transcode` request using the `compatibility` profile (MP4 + H.264/AAC + faststart) and reuses existing pending/running tasks for the same `sourceId`.
- [ ] 1.2 Expose “unplayable” signals needed by UI (player error state and/or “no supported track” after load) so the screen can decide when to show compatibility recovery.
- [ ] 1.3 Update the playback error UI to include “Create compatible copy” (disabled with explanation when processing is unavailable) alongside the existing retry action.
- [ ] 1.4 When a compatibility task completes, surface an “Open compatible copy” action that routes to the derived output file (linked via `derivedFromId`).

## 2. Fullscreen + Keyboard

- [ ] 2.1 Refactor `VideoPlayerCard` to expose an imperative `enterFullscreen()` handle to the parent (so non-UI triggers can use the same `VideoView` call path).
- [ ] 2.2 Update `useVideoKeyboard` integration on the video detail screen so `F` triggers `enterFullscreen()` (and falls back to the existing toast only when the request fails).
- [ ] 2.3 Add/adjust fullscreen-related tests to cover the keyboard path and the fallback behavior.

## 3. Resume Playback Robustness

- [ ] 3.1 Persist `lastPlaybackPositionMs` with throttling while playing (and still persist on unmount) when `videoResumePlayback` is enabled.
- [ ] 3.2 Ensure resume seeking is applied once when the player becomes ready and does not fight user-initiated seeking after playback starts.
- [ ] 3.3 Add tests for resume persistence (throttling) and resume application timing.

## 4. Validation

- [ ] 4.1 Run `pnpm test` and fix any regressions in video player, keyboard shortcuts, and processing workflows.
- [ ] 4.2 Run `pnpm typecheck && pnpm lint && pnpm format:check` to ensure the change meets repo quality gates.
- [ ] 4.3 Confirm `openspec status --change "improve-video-playback"` reports all apply-required artifacts complete.

