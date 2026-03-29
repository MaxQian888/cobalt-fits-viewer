import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { GeoLocation, ObservationPlan } from "../../../lib/fits/types";
import type { PlanReminderIssue } from "../../../lib/notifications/planReminders";
import { PlanObservationSheet } from "../PlanObservationSheet";

const mockCreateObservationPlan = jest.fn(async () => true);
const mockUpdateObservationPlan = jest.fn(async () => true);
const mockSetTelescope = jest.fn();
const mockSetCamera = jest.fn();
const mockSetMount = jest.fn();
const mockSetFilterInput = jest.fn();
const mockAddFilter = jest.fn();
const mockRemoveFilter = jest.fn();
const mockResetEquipment = jest.fn();
const mockBuildEquipmentObject = jest.fn(() => ({}));
const mockSetLocationName = jest.fn();
const mockSetLatitudeInput = jest.fn();
const mockSetLongitudeInput = jest.fn();
const mockUseCurrentLocation = jest.fn();
const mockResetLocation = jest.fn();
const mockValidateAndBuild = jest.fn<GeoLocation | undefined | null, [unknown]>(() => undefined);
const mockConsumeLastPlanReminderIssue = jest.fn<PlanReminderIssue | null, []>(() => null);
let mockPlans: ObservationPlan[] = [];
let mockIsLandscape = false;
let mockSyncing = false;

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock("../../../hooks/common/useScreenOrientation", () => ({
  useScreenOrientation: () => ({ isLandscape: mockIsLandscape }),
}));

jest.mock("../../../hooks/sessions/useCalendar", () => ({
  useCalendar: () => ({
    createObservationPlan: mockCreateObservationPlan,
    updateObservationPlan: mockUpdateObservationPlan,
    plans: mockPlans,
    syncing: mockSyncing,
    consumeLastPlanReminderIssue: mockConsumeLastPlanReminderIssue,
  }),
}));

jest.mock("../../../hooks/sessions/useEquipmentFields", () => ({
  useEquipmentFields: () => ({
    telescope: "",
    camera: "",
    mount: "",
    filters: [],
    filterInput: "",
    setTelescope: mockSetTelescope,
    setCamera: mockSetCamera,
    setMount: mockSetMount,
    setFilterInput: mockSetFilterInput,
    addFilter: mockAddFilter,
    removeFilter: mockRemoveFilter,
    buildEquipmentObject: mockBuildEquipmentObject,
    resetEquipment: mockResetEquipment,
  }),
}));

jest.mock("../../../hooks/sessions/useLocationFields", () => ({
  useLocationFields: () => ({
    locationName: "",
    latitudeInput: "",
    longitudeInput: "",
    setLocationName: mockSetLocationName,
    setLatitudeInput: mockSetLatitudeInput,
    setLongitudeInput: mockSetLongitudeInput,
    useCurrentLocation: mockUseCurrentLocation,
    validateAndBuild: mockValidateAndBuild,
    resetLocation: mockResetLocation,
  }),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: { defaultReminderMinutes: number }) => unknown) =>
    selector({ defaultReminderMinutes: 30 }),
}));

jest.mock("../../../stores/observation/useTargetStore", () => ({
  useTargetStore: (
    selector: (state: {
      targets: Array<{
        id: string;
        name: string;
        aliases: string[];
      }>;
    }) => unknown,
  ) =>
    selector({
      targets: [{ id: "t1", name: "M42", aliases: ["Orion"] }],
    }),
}));

jest.mock("../../../lib/targets/targetRefs", () => ({
  resolveTargetId: jest.fn(() => "t1"),
  resolveTargetName: jest.fn((input: { name?: string }) => input.name ?? "M42"),
}));

const makePlan = (overrides: Partial<ObservationPlan> = {}): ObservationPlan => ({
  id: "plan-1",
  title: "Plan A",
  targetId: "t1",
  targetName: "M42",
  startDate: "2025-03-10T21:00:00.000Z",
  endDate: "2025-03-10T22:00:00.000Z",
  reminderMinutes: 30,
  createdAt: 1,
  status: "planned",
  ...overrides,
});

describe("PlanObservationSheet", () => {
  const onClose = jest.fn();
  let alertSpy: jest.SpyInstance;
  const initialDate = new Date("2025-03-10T12:00:00.000Z");

  const pressSave = async () => {
    await act(async () => {
      fireEvent.press(screen.getByTestId("e2e-action-plan-save"));
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockPlans = [];
    mockIsLandscape = false;
    mockSyncing = false;
    mockValidateAndBuild.mockReturnValue(undefined);
    mockBuildEquipmentObject.mockReturnValue({});
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it("shows conflict warning and blocks direct save when overlap exists", async () => {
    const base = new Date("2025-03-10T12:00:00.000Z");
    base.setHours(20, 0, 0, 0);
    const overlapEnd = new Date(base);
    overlapEnd.setHours(23, 59, 0, 0);
    mockPlans = [
      makePlan({
        startDate: base.toISOString(),
        endDate: overlapEnd.toISOString(),
      }),
    ];
    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    await pressSave();

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        "sessions.planConflictTitle",
        expect.stringContaining("sessions.planConflictSavePrompt"),
        expect.any(Array),
      );
    });
    expect(mockCreateObservationPlan).not.toHaveBeenCalled();
  });

  it("saves after the user confirms a conflicting plan and summarizes extra conflicts", async () => {
    const base = new Date(initialDate);
    base.setHours(20, 0, 0, 0);
    mockPlans = [
      makePlan({
        id: "plan-a",
        title: "Plan A",
        startDate: new Date(base).toISOString(),
        endDate: new Date(new Date(base).setHours(23, 59, 0, 0)).toISOString(),
      }),
      makePlan({
        id: "plan-b",
        title: "Plan B",
        startDate: new Date(new Date(base).setMinutes(15)).toISOString(),
        endDate: new Date(new Date(base).setHours(22, 15, 0, 0)).toISOString(),
      }),
      makePlan({
        id: "plan-c",
        title: "Plan C",
        startDate: new Date(new Date(base).setMinutes(30)).toISOString(),
        endDate: new Date(new Date(base).setHours(22, 30, 0, 0)).toISOString(),
      }),
      makePlan({
        id: "plan-d",
        title: "Plan D",
        startDate: new Date(new Date(base).setMinutes(45)).toISOString(),
        endDate: new Date(new Date(base).setHours(22, 45, 0, 0)).toISOString(),
      }),
    ];

    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    await pressSave();

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalled();
    });

    const buttons = alertSpy.mock.calls.at(-1)?.[2] as Array<{
      text: string;
      onPress?: () => void;
    }>;
    expect(alertSpy).toHaveBeenCalledWith(
      "sessions.planConflictTitle",
      expect.stringContaining("Plan A, Plan B, Plan C +1"),
      expect.any(Array),
    );

    buttons.find((button) => button.text === "sessions.planConflictSaveAnyway")?.onPress?.();

    await waitFor(() => {
      expect(mockCreateObservationPlan).toHaveBeenCalledWith(
        expect.objectContaining({ targetName: "M42" }),
      );
    });
  });

  it("saves directly when no conflict exists", async () => {
    mockPlans = [];
    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    await pressSave();

    await waitFor(() => {
      expect(mockCreateObservationPlan).toHaveBeenCalledWith(
        expect.objectContaining({ targetName: "M42" }),
      );
    });
  });

  it("shows an invalid range error when end time is not after start time", async () => {
    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    const endHourMinus = screen.getByTestId("e2e-action-plan-end-hour-minus");
    fireEvent.press(endHourMinus);
    fireEvent.press(endHourMinus);
    fireEvent.press(endHourMinus);
    fireEvent.press(endHourMinus);

    await pressSave();

    expect(Alert.alert).toHaveBeenCalledWith("common.error", "sessions.invalidTimeRange");
    expect(mockCreateObservationPlan).not.toHaveBeenCalled();
  });

  it("does not save when location validation fails", async () => {
    mockValidateAndBuild.mockImplementationOnce(() => null);

    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    await pressSave();

    expect(mockCreateObservationPlan).not.toHaveBeenCalled();
    expect(mockUpdateObservationPlan).not.toHaveBeenCalled();
  });

  it("applies reminder and status selections plus quick schedule controls before create", async () => {
    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-plan-shift-day-forward"));
    fireEvent.press(screen.getByText("sessions.durationPresets.h1"));
    fireEvent.press(screen.getByText("sessions.reminderOptions.min15"));
    fireEvent.press(screen.getByText("sessions.status.cancelled"));

    await pressSave();

    const expectedStart = new Date(initialDate);
    expectedStart.setHours(20, 0, 0, 0);
    expectedStart.setDate(expectedStart.getDate() + 1);
    const expectedEnd = new Date(expectedStart);
    expectedEnd.setMinutes(expectedEnd.getMinutes() + 60);

    await waitFor(() => {
      expect(mockCreateObservationPlan).toHaveBeenCalledWith(
        expect.objectContaining({
          targetName: "M42",
          reminderMinutes: 15,
          status: "cancelled",
          startDate: expectedStart.toISOString(),
          endDate: expectedEnd.toISOString(),
        }),
      );
    });
  });

  it("handles alias suggestions, clears selected targets, and exercises time adjustment controls", async () => {
    const resolveTargetIdMock = jest.requireMock("../../../lib/targets/targetRefs")
      .resolveTargetId as jest.Mock;
    resolveTargetIdMock.mockImplementation((input: { name?: string }) =>
      input.name === "M42" ? "t1" : undefined,
    );
    mockBuildEquipmentObject.mockReturnValueOnce({ telescope: "Scope" });

    render(<PlanObservationSheet visible onClose={onClose} existingPlan={makePlan()} />);

    fireEvent.changeText(screen.getByTestId("e2e-input-plan-target"), "orion");
    expect(screen.getByText("M42")).toBeTruthy();
    fireEvent.press(screen.getByText("M42"));
    fireEvent.changeText(screen.getByTestId("e2e-input-plan-target"), "NGC 7000");
    fireEvent.press(screen.getByTestId("e2e-action-plan-shift-day-backward"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-start-hour-minus"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-start-minute-minus"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-start-minute-plus"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-start-hour-plus"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-end-minute-minus"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-end-minute-plus"));
    fireEvent.press(screen.getByTestId("e2e-action-plan-end-hour-plus"));
    fireEvent.changeText(screen.getByTestId("e2e-input-plan-title"), "Updated Target");
    await pressSave();

    await waitFor(() => {
      expect(mockUpdateObservationPlan).toHaveBeenCalledWith(
        "plan-1",
        expect.objectContaining({
          title: "Updated Target",
          targetId: undefined,
          targetName: "NGC 7000",
          equipment: { telescope: "Scope" },
        }),
      );
    });
  });

  it("adds reminder warning text after a successful create", async () => {
    mockConsumeLastPlanReminderIssue.mockImplementationOnce(() => "permissionDenied");

    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    await pressSave();

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        "common.success",
        expect.stringContaining("sessions.planCreated"),
      );
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.success",
      expect.stringContaining("sessions.planReminderPermissionDenied"),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("maps unavailable reminder issues on create success", async () => {
    mockConsumeLastPlanReminderIssue.mockImplementationOnce(() => "unavailable");

    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    await pressSave();

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        "common.success",
        expect.stringContaining("sessions.planReminderUnavailable"),
      );
    });
  });

  it("updates an existing plan and appends reminder warnings on save", async () => {
    mockConsumeLastPlanReminderIssue.mockImplementationOnce(() => "scheduleFailed");
    const existingPlan = makePlan({
      title: "Existing Plan",
      notes: "Existing Notes",
      equipment: {
        telescope: "Scope",
        camera: "Camera",
        mount: "Mount",
        filters: ["Ha"],
      },
      location: {
        latitude: 39.9042,
        longitude: 116.4074,
        placeName: "Beijing",
      },
      reminderMinutes: 60,
      status: "planned",
    });

    render(<PlanObservationSheet visible onClose={onClose} existingPlan={existingPlan} />);

    fireEvent.changeText(screen.getByTestId("e2e-input-plan-title"), "Updated Plan");
    fireEvent.press(screen.getByTestId("e2e-action-plan-status-completed"));
    await pressSave();

    await waitFor(() => {
      expect(mockUpdateObservationPlan).toHaveBeenCalledWith(
        "plan-1",
        expect.objectContaining({
          title: "Updated Plan",
          status: "completed",
        }),
      );
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.success",
      expect.stringContaining("sessions.planUpdated"),
    );
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.success",
      expect.stringContaining("sessions.planReminderScheduleFailed"),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("resets hook-backed equipment and location state when toggling edit mode", () => {
    const existingPlan = makePlan({
      equipment: {
        telescope: "Scope",
        camera: "Camera",
        mount: "Mount",
        filters: ["Ha"],
      },
      location: {
        latitude: 39.9042,
        longitude: 116.4074,
        placeName: "Beijing",
      },
      reminderMinutes: 60,
      status: "cancelled",
    });

    const { rerender } = render(
      <PlanObservationSheet visible onClose={onClose} existingPlan={existingPlan} />,
    );

    expect(mockResetEquipment).toHaveBeenCalledWith(existingPlan.equipment);
    expect(mockResetLocation).toHaveBeenCalledWith(existingPlan.location);

    rerender(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="NGC 7000"
      />,
    );

    expect(mockResetEquipment).toHaveBeenLastCalledWith();
    expect(mockResetLocation).toHaveBeenLastCalledWith();
  });

  it("delegates current-location selection to the location helper", () => {
    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-plan-use-current-location"));

    expect(mockUseCurrentLocation).toHaveBeenCalledWith(expect.any(Function));
  });

  it("closes when the bottom sheet is dismissed externally", () => {
    render(
      <PlanObservationSheet
        visible
        onClose={onClose}
        initialDate={initialDate}
        initialTargetName="M42"
      />,
    );

    screen.getByTestId("bottom-sheet").props.onOpenChange(false);

    expect(onClose).toHaveBeenCalled();
  });

  it("uses compact layout and loading label when syncing in landscape mode", () => {
    mockIsLandscape = true;
    mockSyncing = true;

    render(<PlanObservationSheet visible onClose={onClose} initialTargetName="M42" />);

    expect(screen.queryByText("sessions.useCurrentLocation")).toBeNull();
    expect(screen.getByText("common.loading")).toBeTruthy();
  });
});
