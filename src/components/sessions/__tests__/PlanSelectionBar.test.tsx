import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PlanSelectionBar } from "../PlanSelectionBar";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

describe("PlanSelectionBar", () => {
  const onClose = jest.fn();
  const onToggleSelectAll = jest.fn();
  const onShiftOneDay = jest.fn();
  const onShiftOneWeek = jest.fn();
  const onMarkPlanned = jest.fn();
  const onMarkCompleted = jest.fn();
  const onMarkCancelled = jest.fn();
  const onBatchSync = jest.fn();
  const onBatchUnsync = jest.fn();
  const onBatchDelete = jest.fn();

  const renderBar = (overrides: Partial<React.ComponentProps<typeof PlanSelectionBar>> = {}) =>
    render(
      <PlanSelectionBar
        selectedCount={2}
        calendarSyncEnabled
        syncing={false}
        isLandscape={false}
        onClose={onClose}
        onToggleSelectAll={onToggleSelectAll}
        onShiftOneDay={onShiftOneDay}
        onShiftOneWeek={onShiftOneWeek}
        onMarkPlanned={onMarkPlanned}
        onMarkCompleted={onMarkCompleted}
        onMarkCancelled={onMarkCancelled}
        onBatchSync={onBatchSync}
        onBatchUnsync={onBatchUnsync}
        onBatchDelete={onBatchDelete}
        {...overrides}
      />,
    );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders labels and triggers every action when selection is active", () => {
    renderBar();

    expect(screen.getByText("2 common.selected")).toBeTruthy();
    expect(screen.getByText("sessions.planSelectAll")).toBeTruthy();
    expect(screen.getByText("sessions.planShiftOneDay")).toBeTruthy();
    expect(screen.getByText("sessions.planShiftOneWeek")).toBeTruthy();
    expect(screen.getByText("sessions.status.planned")).toBeTruthy();
    expect(screen.getByText("sessions.status.completed")).toBeTruthy();
    expect(screen.getByText("sessions.status.cancelled")).toBeTruthy();
    expect(screen.getByText("sessions.batchSync")).toBeTruthy();
    expect(screen.getByText("sessions.batchUnsync")).toBeTruthy();
    expect(screen.getByText("common.delete")).toBeTruthy();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-close"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-select-all"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-shift-day"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-shift-week"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-status-planned"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-status-completed"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-status-cancelled"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-batch-sync"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-batch-unsync"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__plans-selection-delete"));

    expect(onClose).toHaveBeenCalled();
    expect(onToggleSelectAll).toHaveBeenCalled();
    expect(onShiftOneDay).toHaveBeenCalled();
    expect(onShiftOneWeek).toHaveBeenCalled();
    expect(onMarkPlanned).toHaveBeenCalled();
    expect(onMarkCompleted).toHaveBeenCalled();
    expect(onMarkCancelled).toHaveBeenCalled();
    expect(onBatchSync).toHaveBeenCalled();
    expect(onBatchUnsync).toHaveBeenCalled();
    expect(onBatchDelete).toHaveBeenCalled();
  });

  it("hides sync actions when calendar sync is disabled", () => {
    renderBar({ calendarSyncEnabled: false });

    expect(screen.queryByTestId("e2e-action-tabs__plans-selection-batch-sync")).toBeNull();
    expect(screen.queryByTestId("e2e-action-tabs__plans-selection-batch-unsync")).toBeNull();
  });

  it("omits text labels in landscape mode", () => {
    renderBar({ isLandscape: true });

    expect(screen.queryByText("sessions.planSelectAll")).toBeNull();
    expect(screen.queryByText("sessions.planShiftOneDay")).toBeNull();
    expect(screen.queryByText("sessions.batchSync")).toBeNull();
  });

  it("disables selection actions when nothing is selected or syncing is active", () => {
    renderBar({ selectedCount: 0, syncing: true });

    expect(
      screen.getByTestId("e2e-action-tabs__plans-selection-shift-day").props.accessibilityState,
    ).toEqual(expect.objectContaining({ disabled: true }));
    expect(
      screen.getByTestId("e2e-action-tabs__plans-selection-batch-sync").props.accessibilityState,
    ).toEqual(expect.objectContaining({ disabled: true }));
  });
});
