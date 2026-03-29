# onboarding-restart Specification

## Purpose
Define runtime onboarding restart behavior so users can relaunch the full-screen onboarding flow from settings without restarting the app or corrupting onboarding state.
## Requirements
### Requirement: Restart onboarding during runtime
The system SHALL allow a user to restart the full-screen onboarding guide while the app is running, without requiring an app relaunch.

#### Scenario: Restart onboarding from settings shows guide immediately
- **WHEN** the user triggers "Restart Guide" from in-app settings and confirms
- **THEN** the system resets onboarding state and shows the onboarding guide in the same app session
- **THEN** the onboarding guide blocks interaction with the main UI until it is completed or skipped

### Requirement: Completing or skipping onboarding completes onboarding state
When the onboarding guide is visible, the system MUST mark onboarding as completed when the user completes the final step or chooses to skip.

#### Scenario: Completing the final step dismisses onboarding
- **WHEN** the user is on the last onboarding step and selects "Get Started"
- **THEN** the system sets onboarding state to completed
- **THEN** the onboarding guide is dismissed and the user can use the main UI

#### Scenario: Skipping onboarding dismisses onboarding
- **WHEN** the user selects "Skip" from the onboarding guide
- **THEN** the system sets onboarding state to completed
- **THEN** the onboarding guide is dismissed and the user can use the main UI

### Requirement: Restarting onboarding resets tooltip guide progress
Restarting the full-screen onboarding guide MUST reset tooltip guide progress so feature tips can be shown again after onboarding is completed.

#### Scenario: Restart onboarding clears tooltip guide completion
- **WHEN** the user restarts onboarding
- **THEN** the system clears tooltip guide completion and per-page completion state
- **THEN** no tooltip guide is active until the user completes or skips the full-screen onboarding again

### Requirement: E2E mode bypasses onboarding UI
When the app is running in E2E mode, the system MUST NOT display the full-screen onboarding UI regardless of persisted onboarding state.

#### Scenario: In E2E mode onboarding is not shown
- **WHEN** the app is running in E2E mode and onboarding state is incomplete
- **THEN** the onboarding UI is not displayed
