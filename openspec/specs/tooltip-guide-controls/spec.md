# tooltip-guide-controls Specification

## Purpose
Define tooltip-guide controls and target validation so page-level skipping works predictably and guide tips attach only to the intended UI elements.
## Requirements
### Requirement: Tooltip guide provides per-page skip and skip-all controls
When the tooltip guide is active, the UI MUST provide both a per-page skip action and a skip-all action.

#### Scenario: User skips the current page
- **WHEN** the user selects "Skip this page" while viewing a tooltip step on a page
- **THEN** the system marks the current page as completed for the tooltip guide
- **THEN** the tooltip guide is dismissed for the current page

#### Scenario: User skips the entire tooltip guide
- **WHEN** the user selects "Skip guide" while viewing a tooltip step
- **THEN** the system marks the tooltip guide as completed
- **THEN** no further tooltip steps are shown on any page

### Requirement: Tooltip guide completes when all pages are completed
The system MUST mark the tooltip guide as completed when all configured guide pages are completed, regardless of whether completion occurred via advancing steps or skipping pages.

#### Scenario: Skipping the last remaining page completes the guide
- **WHEN** the user selects "Skip this page" on the last remaining incomplete guide page
- **THEN** the system marks the tooltip guide as completed

#### Scenario: Completing the last step of the last remaining page completes the guide
- **WHEN** the user selects "Done" on the last tooltip step of the last remaining incomplete guide page
- **THEN** the system marks the tooltip guide as completed

### Requirement: Tooltip steps render only on the configured target
A tooltip step MUST only render on a `GuideTarget` whose `name` matches the configured `targetName` for that page and step order.

#### Scenario: Mismatched target name does not show a tooltip
- **WHEN** a tooltip step is active for page "files" and order 0 with configured targetName "files-import"
- **THEN** a `GuideTarget` wrapper with name "files-sort" does not render the tooltip UI

### Requirement: Tooltip guide activation is gated by onboarding and E2E mode
The tooltip guide MUST only activate after full-screen onboarding is completed, and MUST NOT activate in E2E mode.

#### Scenario: Tooltip guide does not activate before onboarding completion
- **WHEN** the user has not completed the full-screen onboarding guide
- **THEN** no tooltip guide steps are shown on tab pages

#### Scenario: Tooltip guide does not activate in E2E mode
- **WHEN** the app is running in E2E mode
- **THEN** no tooltip guide steps are shown
