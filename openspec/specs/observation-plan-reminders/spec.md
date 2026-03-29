# observation-plan-reminders Specification

## Purpose
Define reliable observation-plan reminder behavior so unsynced plans can still schedule local notifications, calendar-linked plans avoid duplicate alerts, and reminder availability stays visible in plan and settings flows.
## Requirements
### Requirement: Unsynced planned items can trigger local reminders

The system MUST schedule an in-app local notification reminder for an observation plan when all conditions are met:

- Plan status is `planned`
- `reminderMinutes` is greater than 0
- Plan is not linked to the system calendar (`calendarEventId` is empty)
- The reminder trigger time (`startDate` minus `reminderMinutes`) is in the future

#### Scenario: User creates an unsynced plan with a reminder

- **WHEN** a user creates a new observation plan that is not linked to a calendar event and sets a reminder time
- **THEN** the system MUST schedule exactly one local notification for that plan at `startDate - reminderMinutes`

#### Scenario: Reminder trigger time is already in the past

- **WHEN** a user creates or updates a plan whose calculated reminder time is earlier than now
- **THEN** the system MUST NOT schedule a local notification for that plan

### Requirement: Local reminders are kept consistent with plan lifecycle changes

The system MUST keep local reminders consistent when a plan changes, including updates to schedule fields, reminder settings, status, and deletion.

#### Scenario: User updates a plan schedule or reminder minutes

- **WHEN** a user updates an existing plan in a way that changes the reminder trigger time
- **THEN** the system MUST cancel the previous reminder (if any) and schedule a new reminder using the updated values

#### Scenario: User disables reminders for a plan

- **WHEN** a user updates a plan and sets `reminderMinutes` to 0
- **THEN** the system MUST cancel any existing local reminder for that plan

#### Scenario: Plan is no longer eligible due to status change

- **WHEN** a plan’s status changes from `planned` to `completed` or `cancelled`
- **THEN** the system MUST cancel any existing local reminder for that plan

#### Scenario: User deletes a plan

- **WHEN** a user deletes an observation plan
- **THEN** the system MUST cancel any existing local reminder for that plan

### Requirement: Calendar-linked plans do not produce duplicate local reminders

The system MUST prevent duplicate reminders when a plan is linked to the system calendar.

#### Scenario: Plan is synced to the system calendar

- **WHEN** a plan becomes linked to the system calendar (a `calendarEventId` is set)
- **THEN** the system MUST cancel any existing local reminder for that plan and MUST NOT schedule a new local reminder while the calendar link exists

#### Scenario: Plan is unlinked from the system calendar

- **WHEN** a plan becomes unlinked from the system calendar (a `calendarEventId` is cleared) and the plan is otherwise eligible for reminders
- **THEN** the system MUST schedule a local reminder for that plan

### Requirement: Reminder scheduling is best-effort and never blocks plan save

The system MUST treat local reminder scheduling as best-effort and MUST NOT prevent saving a plan when notifications are unavailable.

#### Scenario: Notifications permission is denied or notifications are unsupported

- **WHEN** the system attempts to schedule a local reminder but lacks permission or the notifications API is not available
- **THEN** the system MUST still save the plan successfully and MUST provide a user-visible warning that reminders are not available

### Requirement: Existing plans are reconciled on load

The system MUST reconcile local reminders for existing plans after state restoration (for example, app relaunch, backup restore, or version upgrade).

#### Scenario: App loads with future unsynced plans that request reminders

- **WHEN** the app restores plan state containing future plans eligible for local reminders
- **THEN** the system MUST ensure each eligible plan has exactly one scheduled local reminder

#### Scenario: App loads with stale reminders that no longer apply

- **WHEN** the app restores plan state containing a plan that is no longer eligible for a local reminder
- **THEN** the system MUST cancel the stale local reminder for that plan
