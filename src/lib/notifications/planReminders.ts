import { Platform } from "react-native";
import type { ObservationPlan } from "../fits/types";
import { formatTimeHHMM } from "../sessions/format";
import type { DateTriggerInput, SchedulableTriggerInputTypes } from "expo-notifications";

export type PlanReminderIssue = "unavailable" | "permissionDenied" | "scheduleFailed";

export interface SchedulePlanReminderOptions {
  now?: number;
  allowPermissionPrompt?: boolean;
}

export interface SchedulePlanReminderResult {
  notificationId: string | null;
  issue?: PlanReminderIssue;
}

export interface PlanReminderReconcileSummary {
  scheduled: number;
  cancelled: number;
  skipped: number;
  permissionDenied: number;
  unavailable: number;
  errors: number;
}

export interface ReconcilePlanRemindersOptions extends SchedulePlanReminderOptions {
  updatePlan: (planId: string, updates: Partial<ObservationPlan>) => void;
}

export function normalizePlanStatus(
  status: ObservationPlan["status"] | undefined,
): "planned" | "completed" | "cancelled" {
  return status ?? "planned";
}

export function getPlanReminderTriggerTimeMs(
  plan: Pick<ObservationPlan, "startDate" | "reminderMinutes">,
): number | null {
  if (!Number.isFinite(plan.reminderMinutes) || plan.reminderMinutes <= 0) return null;
  const startMs = new Date(plan.startDate).getTime();
  if (!Number.isFinite(startMs)) return null;
  return startMs - plan.reminderMinutes * 60_000;
}

export function isPlanEligibleForLocalReminder(
  plan: ObservationPlan,
  now: number = Date.now(),
): boolean {
  if (normalizePlanStatus(plan.status) !== "planned") return false;
  if (plan.calendarEventId) return false;
  const triggerMs = getPlanReminderTriggerTimeMs(plan);
  if (triggerMs == null) return false;
  return triggerMs > now;
}

function isJestRuntime(): boolean {
  return (
    typeof process !== "undefined" &&
    (process.env?.JEST_WORKER_ID != null || process.env?.NODE_ENV === "test")
  );
}

function shouldDisableNotificationsForPlatform(): boolean {
  // expo-notifications is not supported on web builds in a consistent way.
  // In Jest we mock expo-notifications, so avoid short-circuiting by Platform.OS.
  return Platform.OS === "web" && !isJestRuntime();
}

function buildReminderTitle(plan: ObservationPlan): string {
  const label = plan.title?.trim() || plan.targetName?.trim() || "Observation Plan";
  return `🔭 ${label}`;
}

function buildReminderBody(plan: ObservationPlan): string {
  const start = new Date(plan.startDate);
  const time = Number.isFinite(start.getTime()) ? formatTimeHHMM(start) : "";
  return time ? `Starts at ${time}` : "Plan starts soon";
}

export async function schedulePlanReminderIfNeeded(
  plan: ObservationPlan,
  options: SchedulePlanReminderOptions = {},
): Promise<SchedulePlanReminderResult> {
  const { now = Date.now(), allowPermissionPrompt = false } = options;
  if (!isPlanEligibleForLocalReminder(plan, now)) {
    return { notificationId: null };
  }

  if (shouldDisableNotificationsForPlatform()) {
    return { notificationId: null, issue: "unavailable" };
  }

  let Notifications: typeof import("expo-notifications");
  try {
    // `import()` can bypass Jest CJS mocks in some environments. Use `require` so tests remain stable.
    Notifications = require("expo-notifications");
  } catch {
    return { notificationId: null, issue: "unavailable" };
  }

  try {
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== "granted") {
      if (!allowPermissionPrompt) {
        return { notificationId: null, issue: "permissionDenied" };
      }
      const requested = await Notifications.requestPermissionsAsync();
      if (requested.status !== "granted") {
        return { notificationId: null, issue: "permissionDenied" };
      }
    }

    const triggerMs = getPlanReminderTriggerTimeMs(plan);
    if (triggerMs == null || triggerMs <= now) {
      return { notificationId: null };
    }

    const trigger: DateTriggerInput = {
      type: "date" as SchedulableTriggerInputTypes.DATE,
      date: triggerMs,
    };

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: buildReminderTitle(plan),
        body: buildReminderBody(plan),
        data: {
          planId: plan.id,
        },
      },
      // One-shot date trigger (Expo Notifications typed API).
      trigger,
    });

    return { notificationId };
  } catch {
    return { notificationId: null, issue: "scheduleFailed" };
  }
}

export async function cancelPlanReminderIfNeeded(
  plan: Pick<ObservationPlan, "reminderNotificationId">,
): Promise<void> {
  const notificationId = plan.reminderNotificationId;
  if (!notificationId) return;
  if (shouldDisableNotificationsForPlatform()) return;

  try {
    const Notifications = require("expo-notifications") as typeof import("expo-notifications");
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // best effort
  }
}

export async function reconcilePlanReminders(
  plans: ObservationPlan[],
  options: ReconcilePlanRemindersOptions,
): Promise<PlanReminderReconcileSummary> {
  const summary: PlanReminderReconcileSummary = {
    scheduled: 0,
    cancelled: 0,
    skipped: 0,
    permissionDenied: 0,
    unavailable: 0,
    errors: 0,
  };
  const { updatePlan, now = Date.now(), allowPermissionPrompt = false } = options;

  for (const plan of plans) {
    try {
      const shouldHave = isPlanEligibleForLocalReminder(plan, now);

      if (!shouldHave) {
        if (plan.reminderNotificationId) {
          await cancelPlanReminderIfNeeded(plan);
          updatePlan(plan.id, { reminderNotificationId: undefined });
          summary.cancelled += 1;
        } else {
          summary.skipped += 1;
        }
        continue;
      }

      if (plan.reminderNotificationId) {
        summary.skipped += 1;
        continue;
      }

      const scheduled = await schedulePlanReminderIfNeeded(plan, { now, allowPermissionPrompt });
      if (scheduled.notificationId) {
        updatePlan(plan.id, { reminderNotificationId: scheduled.notificationId });
        summary.scheduled += 1;
      } else if (scheduled.issue === "permissionDenied") {
        summary.permissionDenied += 1;
      } else if (scheduled.issue === "unavailable") {
        summary.unavailable += 1;
      } else if (scheduled.issue) {
        summary.errors += 1;
      } else {
        summary.skipped += 1;
      }
    } catch {
      summary.errors += 1;
    }
  }

  return summary;
}
