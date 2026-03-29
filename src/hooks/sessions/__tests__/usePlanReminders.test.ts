import { act, renderHook } from "@testing-library/react-native";
import { usePlanReminders } from "../usePlanReminders";
import { useSessionStore } from "../../../stores/observation/useSessionStore";
import type { ObservationPlan } from "../../../lib/fits/types";

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}));

jest.mock("../../../lib/logger", () => ({
  LOG_TAGS: {
    Sessions: "Sessions",
  },
  Logger: {
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

const notificationApi = jest.requireMock("expo-notifications") as {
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
    startDate: "2025-03-10T20:00:00.000Z",
    endDate: "2025-03-10T22:00:00.000Z",
    reminderMinutes: 30,
    createdAt: 1,
    ...overrides,
  };
}

describe("usePlanReminders", () => {
  beforeAll(() => {
    jest.useFakeTimers();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.setSystemTime(new Date("2025-03-01T00:00:00.000Z"));
    notificationApi.getPermissionsAsync.mockResolvedValue({ status: "granted" });
    notificationApi.requestPermissionsAsync.mockResolvedValue({ status: "granted" });
    notificationApi.scheduleNotificationAsync.mockResolvedValue("notif-1");
    notificationApi.cancelScheduledNotificationAsync.mockResolvedValue(undefined);

    useSessionStore.setState({
      sessions: [],
      logEntries: [],
      plans: [],
      activeSession: null,
    });
  });

  it("reconciles reminders after hydration: eligible plans get one reminder; ineligible or calendar-linked do not", async () => {
    const eligible = makePlan({ id: "p-eligible" });
    const linked = makePlan({ id: "p-linked", calendarEventId: "event-1" });
    const ineligible = makePlan({ id: "p-ineligible", status: "completed" });
    useSessionStore.setState({ plans: [eligible, linked, ineligible] });

    const hasHydratedSpy = jest.spyOn(useSessionStore.persist, "hasHydrated").mockReturnValue(true);
    const onFinishSpy = jest
      .spyOn(useSessionStore.persist, "onFinishHydration")
      .mockImplementation((cb) => {
        cb(useSessionStore.getState());
        return () => undefined;
      });

    renderHook(() => usePlanReminders());

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const statePlans = useSessionStore.getState().plans;
    expect(notificationApi.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(statePlans.find((p) => p.id === "p-eligible")?.reminderNotificationId).toBe("notif-1");
    expect(statePlans.find((p) => p.id === "p-linked")?.reminderNotificationId).toBeUndefined();
    expect(statePlans.find((p) => p.id === "p-ineligible")?.reminderNotificationId).toBeUndefined();

    hasHydratedSpy.mockRestore();
    onFinishSpy.mockRestore();
  });
});
