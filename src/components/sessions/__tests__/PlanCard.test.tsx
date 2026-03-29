import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ObservationPlan } from "../../../lib/fits/types";
import { PlanCard } from "../PlanCard";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock("../../../stores/observation/useTargetStore", () => ({
  useTargetStore: (
    selector: (state: { targets: Array<{ id: string; name: string }> }) => unknown,
  ) =>
    selector({
      targets: [{ id: "t1", name: "M42" }],
    }),
}));

const makePlan = (overrides: Partial<ObservationPlan> = {}): ObservationPlan => ({
  id: "plan-1",
  title: "M42 Session",
  targetId: "t1",
  targetName: "M42",
  startDate: "2099-03-10T20:00:00.000Z",
  endDate: "2099-03-10T22:00:00.000Z",
  reminderMinutes: 30,
  createdAt: 1,
  status: "planned",
  ...overrides,
});

describe("PlanCard", () => {
  it("shows conflict message when conflictCount is greater than zero", () => {
    render(<PlanCard plan={makePlan()} conflictCount={2} />);
    expect(screen.getByText("sessions.planConflictDetected (2)")).toBeTruthy();
  });

  it("does not show conflict message when there is no conflict", () => {
    render(<PlanCard plan={makePlan()} conflictCount={0} />);
    expect(screen.queryByText("sessions.planConflictDetected")).toBeNull();
  });

  it("shows overdue marker when plan is overdue", () => {
    render(<PlanCard plan={makePlan()} overdue />);
    expect(screen.getByText("sessions.planOverdue")).toBeTruthy();
  });

  it("falls back to the resolved target name, shows calendar sync, and triggers press handlers", () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();

    render(
      <PlanCard
        plan={makePlan({
          title: "",
          calendarEventId: "evt-1",
          notes: "Detailed note",
        })}
        onPress={onPress}
        onLongPress={onLongPress}
      />,
    );

    const m42Texts = screen.getAllByText("M42");
    expect(m42Texts).toHaveLength(2);
    expect(screen.getByText("Detailed note")).toBeTruthy();
    expect(screen.getByText("sessions.status.planned")).toBeTruthy();
    expect(screen.getByText("calendar")).toBeTruthy();

    fireEvent.press(m42Texts[0]);
    fireEvent(m42Texts[0], "onLongPress");

    expect(onPress).toHaveBeenCalled();
    expect(onLongPress).toHaveBeenCalled();
  });

  it("uses compact past-plan rendering without notes or reminder text", () => {
    render(
      <PlanCard
        compact
        plan={makePlan({
          title: "",
          notes: "Hidden note",
          reminderMinutes: 0,
          startDate: "2020-03-10T20:00:00.000Z",
          endDate: "2020-03-10T22:00:00.000Z",
          status: "completed",
        })}
      />,
    );

    expect(screen.queryByText("Hidden note")).toBeNull();
    expect(screen.queryByText("sessions.planOverdue")).toBeNull();
    expect(screen.queryByText("notifications-outline")).toBeNull();
    expect(screen.getByText("checkmark-circle-outline")).toBeTruthy();
    expect(screen.getByText("sessions.status.completed")).toBeTruthy();
  });

  it("renders cancelled status styling and a future calendar icon when there is no conflict", () => {
    render(
      <PlanCard
        plan={makePlan({
          status: "cancelled",
          reminderMinutes: 0,
        })}
      />,
    );

    expect(screen.getByText("sessions.status.cancelled")).toBeTruthy();
    expect(screen.getByText("calendar-outline")).toBeTruthy();
    expect(screen.queryByText("warning-outline")).toBeNull();
  });
});
