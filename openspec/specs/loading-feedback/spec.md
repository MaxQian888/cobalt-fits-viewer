# loading-feedback Specification

## Purpose
Define consistent loading feedback behavior across overlays, banners, and progress UI so loading states animate smoothly, expose determinate progress clearly, and respect reduced-motion expectations.
## Requirements
### Requirement: Loading overlay supports determinate and indeterminate states
The system SHALL provide a full-screen loading overlay that can represent both indeterminate work (no known percent) and determinate work (known percent) without changing the overlay API across screens.

#### Scenario: Indeterminate loading shows spinner + message
- **WHEN** `LoadingOverlay` is visible and `percent` is not provided
- **THEN** the overlay displays a loading indicator and a message
- **THEN** the overlay does not display a percent label or a determinate progress bar

#### Scenario: Determinate loading shows progress at 0% without layout shift
- **WHEN** `LoadingOverlay` is visible and `percent` is provided as `0`
- **THEN** the overlay displays a determinate progress bar at `0%`
- **THEN** the overlay displays a `0%` label
- **THEN** the progress area remains visible as progress increases (no hide/show layout shift)

### Requirement: Loading overlay enters and exits with an animated transition
The system SHALL animate the appearance and dismissal of the full-screen loading overlay and MUST NOT immediately unmount the overlay content when `visible` changes from `true` to `false`.

#### Scenario: Showing the overlay uses a transition and blocks interaction
- **WHEN** `visible` changes from `false` to `true`
- **THEN** the overlay becomes visible via a short transition (e.g., fade in)
- **THEN** the overlay blocks interaction with the underlying UI while visible

#### Scenario: Hiding the overlay completes a transition before unmounting
- **WHEN** `visible` changes from `true` to `false`
- **THEN** the overlay runs a short dismissal transition (e.g., fade out)
- **THEN** the overlay unmounts only after the transition completes

### Requirement: Progress percent is clamped and displayed consistently
The system MUST clamp progress values to the range `0` to `100` and SHALL display the rounded integer percent value in the UI.

#### Scenario: Percent values outside bounds are clamped
- **WHEN** a determinate loading UI is rendered with `percent < 0`
- **THEN** the progress bar is rendered at `0%` and the label displays `0%`
- **WHEN** a determinate loading UI is rendered with `percent > 100`
- **THEN** the progress bar is rendered at `100%` and the label displays `100%`

### Requirement: Thumbnail loading progress uses the same determinate progress presentation
The system SHALL render thumbnail loading progress (banner and per-thumbnail overlay) using the same determinate progress conventions as the shared loading overlay (percent label + clamped progress bar with stable layout while loading).

#### Scenario: Thumbnail loading banner shows percent and progress while thumbnails are loading
- **WHEN** thumbnail generation is in progress and the summary reports `loadingCount > 0`
- **THEN** the banner is visible and displays progress detail and a percent label
- **THEN** the banner displays a determinate progress bar whose width reflects the clamped percent

#### Scenario: Per-thumbnail progress overlay shows stage and percent until ready
- **WHEN** a thumbnail snapshot stage is not `ready`
- **THEN** the per-thumbnail overlay displays the current stage label and a percent label
- **THEN** the overlay displays a determinate progress bar whose width reflects the clamped percent

### Requirement: Reduced-motion mode removes non-essential loading transitions
When the system is in reduced-motion mode, the system MUST remove non-essential loading transitions while preserving functional loading feedback (indicator, message, and progress).

#### Scenario: Reduced-motion mode disables overlay scale transition
- **WHEN** reduced-motion mode is enabled and the full-screen overlay is shown or dismissed
- **THEN** the overlay uses a reduced-motion transition (e.g., opacity-only) or no transition
- **THEN** the overlay still communicates loading state via indicator/message and (when provided) determinate progress
