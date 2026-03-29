# video-playback Specification

## Purpose
Define reliable media playback behavior for keyboard shortcuts, fullscreen and picture-in-picture safety, and resume persistence in the Media Workspace.
## Requirements
### Requirement: Web keyboard shortcuts control playback (including fullscreen)

The system SHALL support keyboard shortcuts for media playback on web that map to the same actions as the on-screen player controls.

#### Scenario: Space toggles play/pause outside of text inputs

- **WHEN** the app is running on web and the user presses `Space` while focus is not inside an `input`, `textarea`, or `select`
- **THEN** the player toggles between playing and paused states

#### Scenario: F enters fullscreen using the same mechanism as the fullscreen button

- **WHEN** the app is running on web and the user presses `F`
- **THEN** the player attempts to enter fullscreen

### Requirement: Resume playback persists reliably

When the `videoResumePlayback` setting is enabled, the system MUST persist the last playback position for media workspace files and MUST restore playback from that position on subsequent opens.

#### Scenario: Position is saved during playback and restored on reopen

- **WHEN** the user plays a video, advances to a non-zero time, and exits the video detail screen
- **THEN** the file’s `lastPlaybackPositionMs` is updated to a value close to the last observed playback time

#### Scenario: Resume is applied only after the player is ready

- **WHEN** the user opens a video detail screen for a file with a non-zero `lastPlaybackPositionMs`
- **THEN** the player seeks to `lastPlaybackPositionMs` only after it is ready to accept seek operations

### Requirement: Fullscreen and picture-in-picture are safe and consistent

For video media, the system SHALL provide user actions to enter fullscreen and (when supported) start picture-in-picture, and MUST degrade gracefully when the platform does not support these features.

#### Scenario: Fullscreen failure does not crash and provides feedback

- **WHEN** the user requests fullscreen and the underlying platform rejects the request
- **THEN** the app remains usable and displays a user-visible error message

#### Scenario: Picture-in-picture is only offered when supported

- **WHEN** the device does not support picture-in-picture
- **THEN** the player does not render a picture-in-picture action
