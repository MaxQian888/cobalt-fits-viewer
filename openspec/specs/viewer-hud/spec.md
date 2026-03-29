# viewer-hud Specification

## Purpose
Define a safe-area aware viewer HUD that keeps current viewing state and common overlay toggles visible and user-controllable in normal and fullscreen viewer layouts.
## Requirements
### Requirement: Viewer HUD is available and user-controllable
The system SHALL provide a compact heads-up display (HUD) within the image viewer route (`/viewer/[id]`) that can be shown or hidden by the user.

The HUD MUST be visible by default when the viewer control panel is hidden and/or when the viewer is in fullscreen mode.

#### Scenario: HUD appears when controls are hidden
- **WHEN** the user hides the viewer control panel
- **THEN** the HUD is visible over the canvas

#### Scenario: HUD can be toggled without affecting viewer state
- **WHEN** the user toggles the HUD visibility from the viewer UI
- **THEN** only the HUD visibility changes and all viewer processing/overlay states remain unchanged

### Requirement: HUD displays current viewing state with localized labels
The HUD MUST display, at minimum:
- Current zoom as a percentage
- Current stretch and colormap using localized labels
- Current HDU number (1-based) when available
- Current frame position for multi-frame content when `totalFrames > 1` (1-based `current/total`)
- WCS status derived from the active calibration source:
  - `Astrometry` when an astrometry.net solve result is active
  - `Imported WCS` when a user-imported WCS file is active
  - `Header WCS` when FITS header WCS is active
  - `No WCS` when no calibration is available

#### Scenario: Data cube shows frame position
- **WHEN** the opened file is multi-frame and `totalFrames` is greater than 1
- **THEN** the HUD shows the current frame as `Frame {currentFrame+1}/{totalFrames}`

#### Scenario: WCS status follows calibration precedence
- **WHEN** both an astrometry solve result and header WCS exist for the same file
- **THEN** the HUD displays `Astrometry` as the WCS status

### Requirement: HUD provides quick toggles for common overlays
The HUD MUST provide quick toggles for common viewer overlays and the toggle state MUST reflect the current viewer state.

At minimum, the HUD MUST support toggling:
- Grid overlay
- Crosshair overlay
- Pixel info (pixel inspector) overlay
- Minimap overlay

#### Scenario: Toggling grid from the HUD updates the canvas overlay
- **WHEN** the user toggles the grid control in the HUD
- **THEN** the grid overlay visibility changes immediately on the canvas

### Requirement: HUD and fixed overlays respect safe-area insets
The system MUST position the HUD and other fixed-corner overlays (for example: stats overlay and compass indicator) so they remain fully visible within the current safe-area insets in both normal and fullscreen modes.

#### Scenario: Fullscreen HUD is not clipped by the status bar/notch
- **WHEN** the viewer enters fullscreen on a device with a non-zero top safe-area inset
- **THEN** the HUD is rendered with a top offset that keeps it fully visible

### Requirement: Collapsed control summary uses localized labels
When the viewer control panel is rendered in a collapsed summary state (for example: bottom sheet snap index 0), the summary MUST display the current stretch and colormap using localized labels.

#### Scenario: Collapsed summary shows localized stretch and colormap
- **WHEN** the viewer control panel is collapsed into its summary state
- **THEN** the summary shows localized stretch and colormap labels that match the currently active settings
