import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../observation";
import {
  mockHaptics,
  mockOptionPickerModal,
  mockResponsiveLayout,
  mockSafeAreaInsets,
  mockSelectorHook,
  mockSeparator,
  mockSettingsHeader,
  mockSettingsRow,
  mockSettingsSection,
  mockSettingsToggleRow,
  mockUseI18n,
  mockPicker,
  resetMockPicker,
} from "./testUtils";

const mockSettingsState = {
  autoGroupByObject: true,
  setAutoGroupByObject: jest.fn(),
  autoDetectDuplicates: true,
  autoTagLocation: false,
  mapPreset: "terrain3d",
  mapShowOverlays: true,
  setAutoDetectDuplicates: jest.fn(),
  setAutoTagLocation: jest.fn(),
  setMapPreset: jest.fn(),
  setMapShowOverlays: jest.fn(),
  sessionGapMinutes: 60,
  setSessionGapMinutes: jest.fn(),
  calendarSyncEnabled: false,
  defaultReminderMinutes: 15,
  setCalendarSyncEnabled: jest.fn(),
  setDefaultReminderMinutes: jest.fn(),
  timelineGrouping: "week",
  setTimelineGrouping: jest.fn(),
  sessionShowExposureCount: true,
  sessionShowTotalExposure: false,
  sessionShowFilters: true,
  setSessionShowExposureCount: jest.fn(),
  setSessionShowTotalExposure: jest.fn(),
  setSessionShowFilters: jest.fn(),
  targetSortBy: "favorite",
  targetSortOrder: "asc",
  targetActionControlMode: "icon",
  targetActionSizePreset: "standard",
  targetActionAutoScaleFromFont: false,
  setTargetSortBy: jest.fn(),
  setTargetSortOrder: jest.fn(),
  setTargetActionControlMode: jest.fn(),
  setTargetActionSizePreset: jest.fn(),
  setTargetActionAutoScaleFromFont: jest.fn(),
  resetSection: jest.fn(),
};

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("./testUtils").mockHaptics(),
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("./testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("./testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("./testUtils").mockSafeAreaInsets(),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("./testUtils").mockSelectorHook(mockSettingsState)(selector),
}));

jest.mock("../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => require("./testUtils").mockPicker,
}));

jest.mock("../../../components/settings", () => {
  const { mockSettingsHeader: header, mockSettingsSection: section } = require("./testUtils");
  return {
    SettingsHeader: header,
    SettingsSection: section,
  };
});

jest.mock("../../../components/common/SettingsRow", () => ({
  SettingsRow: require("./testUtils").mockSettingsRow,
}));

jest.mock("../../../components/common/SettingsToggleRow", () => ({
  SettingsToggleRow: require("./testUtils").mockSettingsToggleRow,
}));

jest.mock("../../../components/common/OptionPickerModal", () => ({
  OptionPickerModal: require("./testUtils").mockOptionPickerModal,
}));

jest.mock("heroui-native", () => {
  const { mockSeparator: mockSeparatorComponent } = require("./testUtils");
  return {
    Separator: mockSeparatorComponent,
  };
});

describe("settings/observation.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMockPicker();
    mockSettingsState.targetSortBy = "favorite";
    mockSettingsState.targetSortOrder = "asc";
    mockSettingsState.targetActionControlMode = "icon";
    mockSettingsState.targetActionSizePreset = "standard";
    mockSettingsState.mapPreset = "terrain3d";
    mockSettingsState.defaultReminderMinutes = 15;
    mockSettingsState.timelineGrouping = "week";
    mockSettingsState.autoDetectDuplicates = true;
    mockSettingsState.autoTagLocation = false;
    mockSettingsState.mapShowOverlays = true;
    mockSettingsState.calendarSyncEnabled = false;
    mockSettingsState.sessionShowExposureCount = true;
    mockSettingsState.sessionShowTotalExposure = false;
    mockSettingsState.sessionShowFilters = true;
    mockSettingsState.targetActionAutoScaleFromFont = false;
  });

  it("renders the observation settings screen and derived labels", () => {
    render(<Screen />);

    expect(screen.getByTestId("e2e-screen-settings__observation")).toBeTruthy();
    expect(screen.getByText("settings.targetSortFavorite")).toBeTruthy();
    expect(screen.getByText("location.preset3D")).toBeTruthy();
  });

  it("opens the session gap picker", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__observation-open-session-gap"));

    expect(mockPicker.openPicker).toHaveBeenCalledWith("sessionGap");
  });

  it("updates the target action control mode through picker selections", () => {
    mockPicker.activePicker = "targetActionControlMode";

    render(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.targetActionControlMode-checkbox"));

    expect(mockSettingsState.setTargetActionControlMode).toHaveBeenCalledWith("checkbox");
  });

  it("toggles observation defaults and display flags", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("settings-toggle-settings.autoGroupByObject"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.sessionShowTotalExposure"));

    expect(mockSettingsState.setAutoGroupByObject).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setSessionShowTotalExposure).toHaveBeenCalledWith(true);
  });

  it("renders label branches for target sort, map preset, reminder and timeline grouping", () => {
    const { rerender } = render(<Screen />);

    mockSettingsState.targetSortBy = "name";
    mockSettingsState.mapPreset = "standard";
    mockSettingsState.defaultReminderMinutes = 0;
    mockSettingsState.timelineGrouping = "day";
    rerender(<Screen />);
    expect(screen.getByText("settings.targetSortName")).toBeTruthy();
    expect(screen.getByText("location.presetStandard")).toBeTruthy();
    expect(screen.getByText("sessions.noReminder")).toBeTruthy();
    expect(screen.getByText("settings.groupByDay")).toBeTruthy();

    mockSettingsState.targetSortBy = "date";
    mockSettingsState.mapPreset = "dark";
    mockSettingsState.timelineGrouping = "month";
    rerender(<Screen />);
    expect(screen.getByText("settings.targetSortDate")).toBeTruthy();
    expect(screen.getByText("location.presetDark")).toBeTruthy();
    expect(screen.getByText("settings.groupByMonth")).toBeTruthy();

    mockSettingsState.targetSortBy = "frames";
    mockSettingsState.mapPreset = "satellite";
    rerender(<Screen />);
    expect(screen.getByText("settings.targetSortFrames")).toBeTruthy();
    expect(screen.getByText("location.presetSatellite")).toBeTruthy();

    mockSettingsState.targetSortBy = "exposure";
    rerender(<Screen />);
    expect(screen.getByText("settings.targetSortExposure")).toBeTruthy();
  });

  it("applies additional picker selections and location/session toggles", () => {
    mockPicker.activePicker = "targetSortBy";
    const { rerender } = render(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.targetSortBy-date"));
    expect(mockSettingsState.setTargetSortBy).toHaveBeenCalledWith("date");

    mockPicker.activePicker = "targetSortOrder";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.targetSortOrder-desc"));
    expect(mockSettingsState.setTargetSortOrder).toHaveBeenCalledWith("desc");

    mockPicker.activePicker = "targetActionSizePreset";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.targetActionSizePreset-accessible"));
    expect(mockSettingsState.setTargetActionSizePreset).toHaveBeenCalledWith("accessible");

    mockPicker.activePicker = "mapPreset";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.mapPreset-dark"));
    expect(mockSettingsState.setMapPreset).toHaveBeenCalledWith("dark");

    mockPicker.activePicker = "reminder";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.defaultReminder-0"));
    expect(mockSettingsState.setDefaultReminderMinutes).toHaveBeenCalledWith(0);

    mockPicker.activePicker = "timelineGrouping";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.timelineGrouping-day"));
    expect(mockSettingsState.setTimelineGrouping).toHaveBeenCalledWith("day");

    fireEvent.press(screen.getByTestId("settings-toggle-settings.autoDetectDuplicates"));
    fireEvent.press(screen.getByTestId("settings-toggle-location.autoTag"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.mapShowOverlays"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.calendarSync"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.sessionShowExposureCount"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.sessionShowFilters"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.targetActionAutoScaleFromFont"));

    expect(mockSettingsState.setAutoDetectDuplicates).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setAutoTagLocation).toHaveBeenCalledWith(true);
    expect(mockSettingsState.setMapShowOverlays).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setCalendarSyncEnabled).toHaveBeenCalledWith(true);
    expect(mockSettingsState.setSessionShowExposureCount).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setSessionShowFilters).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setTargetActionAutoScaleFromFont).toHaveBeenCalledWith(true);
  });

  it("resets the observation section", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("reset-settings.targetDefaults"));

    expect(mockSettingsState.resetSection).toHaveBeenCalledWith("observation");
  });
});
