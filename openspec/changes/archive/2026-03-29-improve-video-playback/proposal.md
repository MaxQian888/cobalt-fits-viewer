## Why

Video playback is already present in the app, but the experience is inconsistent across platforms and formats: common codec/container combinations can fail to play, the error state does not always provide a clear recovery path, and some interaction flows (keyboard fullscreen, resume behavior) feel incomplete. Tightening playback reliability and recovery will reduce user friction and make the Media Workspace viable for more real-world capture files.

## What Changes

- Improve playback failure handling by detecting unsupported sources (or runtime decode failures) and presenting actionable next steps instead of a dead-end error state.
- Add a first-class “make playable” path: create a compatible derived file (MP4 + H.264/AAC + faststart) via the existing FFmpeg processing pipeline and allow opening the output directly from the player.
- Make fullscreen behavior consistent and discoverable, including working keyboard shortcuts on web and more reliable orientation/state handling on mobile.
- Make resume playback more robust by persisting the last position more reliably (not only on unmount) and restoring it deterministically when the player is ready.
- Improve media metadata surfaced to the user (codec/support hints) so it’s easier to understand why a file fails and what the app can do about it.

## Capabilities

### New Capabilities

- `video-playback`: Define and enforce expected behavior for video/audio playback in the Media Workspace (controls, fullscreen/PiP, keyboard shortcuts, resume, and error recovery UI).
- `video-playback-compatibility`: Define the workflow that converts unsupported or failing sources into a compatible derived file and wires that workflow into the playback error state.

### Modified Capabilities

<!-- None -->

## Impact

- Routes/UI: `src/app/video/[id].tsx`, `src/components/video/*`, `src/components/common/QuickLookModal.tsx`
- Hooks/state: `src/hooks/video/*`, `src/stores/files/useFitsStore.ts`
- Core logic: `src/lib/video/*` (metadata/support detection), `src/hooks/video/useVideoProcessing.ts` integration points
- Testing: update/add Jest tests around playback error recovery and compatibility workflow; update E2E parity expectations if navigation/actions change.

