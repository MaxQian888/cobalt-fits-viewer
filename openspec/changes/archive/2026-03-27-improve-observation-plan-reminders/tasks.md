## 1. Data Model & Persistence

- [x] 1.1 Extend `ObservationPlan` in `src/lib/fits/types.ts` with an optional local reminder field (e.g. `reminderNotificationId?: string`).
- [x] 1.2 Update plan migration/normalization in `src/stores/observation/useSessionStore.ts` (`migratePlan`) to preserve the new optional field and default it safely.
- [x] 1.3 Update any plan draft/clone helpers (e.g. `ObservationPlanDraft` / `duplicatePlanToDraft`) to ensure the reminder notification field is not accidentally copied into new drafts.

## 2. Local Reminder Core

- [x] 2.1 Add a reminder module (e.g. `src/lib/notifications/planReminders.ts`) with pure helpers for eligibility and trigger-time calculation.
- [x] 2.2 Implement best-effort schedule/cancel helpers using dynamic import of `expo-notifications`, including permission handling and API-unavailable fallbacks.
- [x] 2.3 Implement a reconcile helper that can bring existing plans into a consistent reminder state (schedule missing reminders, cancel stale ones, avoid duplicates when `calendarEventId` exists).
- [x] 2.4 Add unit tests for the reminder module (pure helpers + mocked Notifications scheduling/cancel behavior).

## 3. Wire Into Plan Write Paths

- [x] 3.1 Update `src/hooks/sessions/useCalendar.ts#createObservationPlan` to schedule a local reminder for eligible plans that are not calendar-linked, and persist the returned notification ID on the plan.
- [x] 3.2 Update `src/hooks/sessions/useCalendar.ts#updateObservationPlan` to reschedule/cancel local reminders when reminder-related fields, status, or calendar linkage changes.
- [x] 3.3 Update `src/hooks/sessions/useCalendar.ts#deleteObservationPlan` to cancel any existing local reminder before removing the plan.
- [x] 3.4 Update calendar maintenance helpers (`syncObservationPlan`, `unsyncObservationPlan`, batch sync/unsync) to cancel or create local reminders based on calendar linkage changes.
- [x] 3.5 Extend `src/hooks/sessions/__tests__/useCalendar.test.ts` to cover local reminder scheduling, cancellation, and calendar-link dedupe.

## 4. Startup Reconciliation

- [x] 4.1 Add a hook/provider (e.g. `src/hooks/sessions/usePlanReminders.ts`) that runs after `useSessionStore` hydration and performs a one-time reminder reconcile for restored plans.
- [x] 4.2 Mount the hook/provider in `src/app/_layout.tsx` alongside other hydration-time providers.
- [x] 4.3 Add tests to cover reconcile-on-hydration behavior (eligible future unsynced plans gain one reminder; ineligible or calendar-linked plans do not).

## 5. UX & Settings

- [x] 5.1 Update `src/app/settings/observation.tsx` so the default reminder configuration is visible when relevant for plans (not only gated by `calendarSyncEnabled`).
- [x] 5.2 Update `src/components/sessions/PlanObservationSheet.tsx` to provide clear user feedback when reminders cannot be scheduled (permission denied / notifications unavailable), without blocking plan save.
- [x] 5.3 Add/adjust i18n strings in `src/i18n/locales/en.ts` and `src/i18n/locales/zh.ts` for reminder availability warnings and any new settings copy.

## 6. Validation & Apply Readiness

- [x] 6.1 Run `pnpm typecheck && pnpm lint && pnpm test` and fix regressions introduced by this change.
- [x] 6.2 Run `openspec validate --change \"improve-observation-plan-reminders\"` and ensure the change is apply-ready.
