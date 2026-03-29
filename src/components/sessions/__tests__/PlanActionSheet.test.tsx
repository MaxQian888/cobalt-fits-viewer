import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PlanActionSheet } from "../PlanActionSheet";
import type { ObservationPlan } from "../../../lib/fits/types";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const makePlan = (overrides: Partial<ObservationPlan> = {}): ObservationPlan => ({
  id: "plan-1",
  title: "M42 session",
  targetName: "M42",
  startDate: "2025-03-10T20:00:00.000Z",
  endDate: "2025-03-10T22:00:00.000Z",
  reminderMinutes: 30,
  createdAt: 1,
  ...overrides,
});

describe("PlanActionSheet", () => {
  const onClose = jest.fn();

  beforeEach(() => jest.clearAllMocks());

  it("returns null when plan is null", () => {
    const { toJSON } = render(<PlanActionSheet visible plan={null} onClose={onClose} />);
    expect(toJSON()).toBeNull();
  });

  it("shows delete action when onDelete is provided", () => {
    render(<PlanActionSheet visible plan={makePlan()} onClose={onClose} onDelete={jest.fn()} />);
    expect(screen.getByText("common.delete")).toBeTruthy();
  });

  it("shows sync action for unsynced plan", () => {
    render(
      <PlanActionSheet visible plan={makePlan()} onClose={onClose} onSyncToCalendar={jest.fn()} />,
    );
    expect(screen.getByText("sessions.syncToCalendar")).toBeTruthy();
  });

  it("shows unsync action for synced plan", () => {
    render(
      <PlanActionSheet
        visible
        plan={makePlan({ calendarEventId: "evt-1" })}
        onClose={onClose}
        onUnsyncFromCalendar={jest.fn()}
      />,
    );
    expect(screen.getByText("sessions.unsyncFromCalendar")).toBeTruthy();
  });

  it("shows status change actions based on current status", () => {
    render(
      <PlanActionSheet
        visible
        plan={makePlan({ status: "planned" })}
        onClose={onClose}
        onStatusChange={jest.fn()}
      />,
    );
    expect(screen.getByText("sessions.status.completed")).toBeTruthy();
    expect(screen.getByText("sessions.status.cancelled")).toBeTruthy();
    expect(screen.queryByText("sessions.status.planned")).toBeNull();
  });

  it("shows duplicate action when onDuplicate is provided", () => {
    render(<PlanActionSheet visible plan={makePlan()} onClose={onClose} onDuplicate={jest.fn()} />);
    expect(screen.getByText("sessions.duplicatePlan")).toBeTruthy();
  });

  it("shows rollover action when onRollover is provided", () => {
    render(<PlanActionSheet visible plan={makePlan()} onClose={onClose} onRollover={jest.fn()} />);
    expect(screen.getByText("sessions.rolloverPlan")).toBeTruthy();
  });

  it("invokes unsynced plan actions with the current plan", () => {
    const onSyncToCalendar = jest.fn();
    const onCreateViaSystemCalendar = jest.fn();
    const onCreateSession = jest.fn();
    const onDuplicate = jest.fn();
    const onRollover = jest.fn();
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const plan = makePlan();

    render(
      <PlanActionSheet
        visible
        plan={plan}
        onClose={onClose}
        onSyncToCalendar={onSyncToCalendar}
        onCreateViaSystemCalendar={onCreateViaSystemCalendar}
        onCreateSession={onCreateSession}
        onDuplicate={onDuplicate}
        onRollover={onRollover}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    fireEvent.press(screen.getByText("sessions.syncToCalendar"));
    fireEvent.press(screen.getByText("sessions.createViaSystemCalendar"));
    fireEvent.press(screen.getByText("sessions.convertToSession"));
    fireEvent.press(screen.getByText("sessions.duplicatePlan"));
    fireEvent.press(screen.getByText("sessions.rolloverPlan"));
    fireEvent.press(screen.getByText("common.edit"));
    fireEvent.press(screen.getByText("common.delete"));

    expect(onSyncToCalendar).toHaveBeenCalledWith(plan);
    expect(onCreateViaSystemCalendar).toHaveBeenCalledWith(plan);
    expect(onCreateSession).toHaveBeenCalledWith(plan);
    expect(onDuplicate).toHaveBeenCalledWith(plan);
    expect(onRollover).toHaveBeenCalledWith(plan);
    expect(onEdit).toHaveBeenCalledWith(plan);
    expect(onDelete).toHaveBeenCalledWith(plan);
  });

  it("renders synced-plan actions and status transitions for a completed plan", () => {
    const onOpenInCalendar = jest.fn();
    const onRefreshFromCalendar = jest.fn();
    const onEditInCalendar = jest.fn();
    const onUnsyncFromCalendar = jest.fn();
    const onStatusChange = jest.fn();
    const plan = makePlan({ title: "", calendarEventId: "evt-1", status: "completed" });

    render(
      <PlanActionSheet
        visible
        plan={plan}
        onClose={onClose}
        onOpenInCalendar={onOpenInCalendar}
        onRefreshFromCalendar={onRefreshFromCalendar}
        onEditInCalendar={onEditInCalendar}
        onUnsyncFromCalendar={onUnsyncFromCalendar}
        onStatusChange={onStatusChange}
      />,
    );

    expect(screen.getByText("M42")).toBeTruthy();
    expect(screen.queryByText("sessions.syncToCalendar")).toBeNull();
    expect(screen.getByText("sessions.openInCalendar")).toBeTruthy();
    expect(screen.getByText("sessions.refreshFromCalendar")).toBeTruthy();
    expect(screen.getByText("sessions.editInCalendar")).toBeTruthy();
    expect(screen.getByText("sessions.unsyncFromCalendar")).toBeTruthy();
    expect(screen.getByText("sessions.status.planned")).toBeTruthy();
    expect(screen.getByText("sessions.status.cancelled")).toBeTruthy();
    expect(screen.queryByText("sessions.status.completed")).toBeNull();

    fireEvent.press(screen.getByText("sessions.openInCalendar"));
    fireEvent.press(screen.getByText("sessions.refreshFromCalendar"));
    fireEvent.press(screen.getByText("sessions.editInCalendar"));
    fireEvent.press(screen.getByText("sessions.unsyncFromCalendar"));
    fireEvent.press(screen.getByText("sessions.status.planned"));
    fireEvent.press(screen.getByText("sessions.status.cancelled"));

    expect(onOpenInCalendar).toHaveBeenCalledWith(plan);
    expect(onRefreshFromCalendar).toHaveBeenCalledWith(plan);
    expect(onEditInCalendar).toHaveBeenCalledWith(plan);
    expect(onUnsyncFromCalendar).toHaveBeenCalledWith(plan);
    expect(onStatusChange).toHaveBeenCalledWith(plan, "planned");
    expect(onStatusChange).toHaveBeenCalledWith(plan, "cancelled");
  });
});
