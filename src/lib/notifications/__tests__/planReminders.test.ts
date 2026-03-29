import {
  cancelPlanReminderIfNeeded,
  getPlanReminderTriggerTimeMs,
  isPlanEligibleForLocalReminder,
  reconcilePlanReminders,
  schedulePlanReminderIfNeeded,
} from "../planReminders";
import type { ObservationPlan } from "../../fits/types";
import { Platform } from "react-native";

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}));

const Notifications = jest.requireMock("expo-notifications") as {
  getPermissionsAsync: jest.Mock;
  requestPermissionsAsync: jest.Mock;
  scheduleNotificationAsync: jest.Mock;
  cancelScheduledNotificationAsync: jest.Mock;
};

function makePlan(overrides: Partial<ObservationPlan> = {}): ObservationPlan {
  return {
    id: "plan-1",
    title: "Plan",
    targetName: "M42",
    startDate: "2030-01-01T20:00:00.000Z",
    endDate: "2030-01-01T22:00:00.000Z",
    reminderMinutes: 30,
    createdAt: 1,
    ...overrides,
  };
}

describe("planReminders", () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    (Platform as any).OS = "ios";
    jest.clearAllMocks();
    Notifications.getPermissionsAsync.mockResolvedValue({ status: "granted" });
    Notifications.requestPermissionsAsync.mockResolvedValue({ status: "granted" });
    Notifications.scheduleNotificationAsync.mockResolvedValue("notif-1");
    Notifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
  });

  afterAll(() => {
    (Platform as any).OS = originalOS;
  });

  describe("getPlanReminderTriggerTimeMs", () => {
    it("returns null when reminderMinutes is 0", () => {
      expect(
        getPlanReminderTriggerTimeMs({ startDate: "2030-01-01T00:00:00.000Z", reminderMinutes: 0 }),
      ).toBeNull();
    });

    it("returns null when startDate is invalid", () => {
      expect(
        getPlanReminderTriggerTimeMs({ startDate: "not-a-date", reminderMinutes: 10 }),
      ).toBeNull();
    });

    it("computes trigger time as startDate - reminderMinutes", () => {
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 15 });
      expect(getPlanReminderTriggerTimeMs(plan)).toBe(
        new Date("2030-01-01T00:45:00.000Z").getTime(),
      );
    });
  });

  describe("isPlanEligibleForLocalReminder", () => {
    it("returns false when plan is calendar-linked", () => {
      const plan = makePlan({ calendarEventId: "event-1" });
      expect(isPlanEligibleForLocalReminder(plan, 0)).toBe(false);
    });

    it("returns false when plan status is not planned", () => {
      const plan = makePlan({ status: "completed" });
      expect(isPlanEligibleForLocalReminder(plan, 0)).toBe(false);
    });

    it("returns false when reminder time is in the past", () => {
      const now = new Date("2030-01-01T00:59:59.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 1 });
      expect(isPlanEligibleForLocalReminder(plan, now)).toBe(false);
    });

    it("returns true when planned, unsynced, reminderMinutes > 0, and trigger is in the future", () => {
      const now = new Date("2030-01-01T00:00:00.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 10 });
      expect(isPlanEligibleForLocalReminder(plan, now)).toBe(true);
    });
  });

  describe("schedulePlanReminderIfNeeded", () => {
    it("skips scheduling when plan is not eligible", async () => {
      const plan = makePlan({ reminderMinutes: 0 });
      const result = await schedulePlanReminderIfNeeded(plan, {
        now: 0,
        allowPermissionPrompt: true,
      });
      expect(result).toEqual({ notificationId: null });
      expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it("schedules a notification when permission is granted", async () => {
      const now = new Date("2029-12-31T00:00:00.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 10 });
      const result = await schedulePlanReminderIfNeeded(plan, {
        now,
        allowPermissionPrompt: false,
      });
      expect(result.notificationId).toBe("notif-1");
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    });

    it("returns permissionDenied when permission is not granted and prompting is disabled", async () => {
      Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: "denied" });
      const now = new Date("2029-12-31T00:00:00.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 10 });
      const result = await schedulePlanReminderIfNeeded(plan, {
        now,
        allowPermissionPrompt: false,
      });
      expect(result).toEqual({ notificationId: null, issue: "permissionDenied" });
      expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it("requests permission when prompting is enabled", async () => {
      Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: "undetermined" });
      const now = new Date("2029-12-31T00:00:00.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 10 });
      const result = await schedulePlanReminderIfNeeded(plan, { now, allowPermissionPrompt: true });
      expect(result.notificationId).toBe("notif-1");
      expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    });

    it("returns scheduleFailed when scheduleNotificationAsync throws", async () => {
      Notifications.scheduleNotificationAsync.mockRejectedValueOnce(new Error("boom"));
      const now = new Date("2029-12-31T00:00:00.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 10 });
      const result = await schedulePlanReminderIfNeeded(plan, { now, allowPermissionPrompt: true });
      expect(result).toEqual({ notificationId: null, issue: "scheduleFailed" });
    });
  });

  describe("cancelPlanReminderIfNeeded", () => {
    it("does nothing when notification id is empty", async () => {
      await cancelPlanReminderIfNeeded({ reminderNotificationId: undefined });
      expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
    });

    it("cancels scheduled notification when id exists", async () => {
      await cancelPlanReminderIfNeeded({ reminderNotificationId: "notif-1" });
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("notif-1");
    });
  });

  describe("reconcilePlanReminders", () => {
    it("cancels stale reminders when plan is no longer eligible", async () => {
      const plan = makePlan({
        status: "completed",
        reminderNotificationId: "stale",
      });
      const updatePlan = jest.fn();

      const summary = await reconcilePlanReminders([plan], { updatePlan, now: 0 });
      expect(summary.cancelled).toBe(1);
      expect(updatePlan).toHaveBeenCalledWith(plan.id, { reminderNotificationId: undefined });
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("stale");
    });

    it("schedules missing reminders for eligible plans", async () => {
      const now = new Date("2029-12-31T00:00:00.000Z").getTime();
      const plan = makePlan({ startDate: "2030-01-01T01:00:00.000Z", reminderMinutes: 10 });
      const updatePlan = jest.fn();

      const summary = await reconcilePlanReminders([plan], {
        updatePlan,
        now,
        allowPermissionPrompt: false,
      });
      expect(summary.scheduled).toBe(1);
      expect(updatePlan).toHaveBeenCalledWith(plan.id, { reminderNotificationId: "notif-1" });
    });

    it("does not schedule reminders for calendar-linked plans", async () => {
      const plan = makePlan({ calendarEventId: "event-1" });
      const updatePlan = jest.fn();

      const summary = await reconcilePlanReminders([plan], { updatePlan, now: 0 });
      expect(summary.scheduled).toBe(0);
      expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });
  });
});
