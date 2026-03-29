# video-playback-compatibility Specification

## Purpose
Define the recovery workflow for unplayable media by creating compatible derived copies, linking outputs to the source, and reusing in-flight compatibility conversions.
## Requirements
### Requirement: Playback failures provide a compatibility conversion action

When a media file cannot be played (for example, decode failure or unsupported codec/container), the system MUST present an actionable recovery path to create a compatible derived file.

#### Scenario: Error state offers “create compatible copy”

- **WHEN** the player enters an error state for a video file
- **THEN** the UI offers an action to create a compatible derived copy of the source

#### Scenario: Compatibility action is disabled when processing is unavailable

- **WHEN** video processing is disabled by settings or the FFmpeg engine is unavailable
- **THEN** the UI does not enqueue a compatibility task and instead explains that processing is unavailable

### Requirement: Compatibility conversion produces a derived playable file linked to the source

The system MUST enqueue a video processing task that outputs a broadly compatible file (MP4 container with H.264/AAC and faststart) and MUST import the output as a new file linked to the source via `derivedFromId`.

#### Scenario: Enqueue creates a transcode task for the current source

- **WHEN** the user chooses to create a compatible copy for a source file
- **THEN** a `transcode` task with the `compatibility` profile is enqueued for that source

#### Scenario: Output file is imported and linked to source

- **WHEN** a compatibility transcode task completes successfully
- **THEN** the output file is imported into the library with `derivedFromId` set to the source file id and `processingTag` set to `transcode`

### Requirement: Duplicate compatibility conversions are avoided

The system MUST avoid enqueueing multiple concurrent compatibility conversions for the same source file.

#### Scenario: Second enqueue reuses in-flight task

- **WHEN** a compatibility conversion for a source file is already pending or running and the user requests it again
- **THEN** no additional task is enqueued and the UI reuses the existing task status/output
