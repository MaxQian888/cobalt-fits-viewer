import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../viewer";
import {
  mockHaptics,
  mockInput,
  mockOptionPickerModal,
  mockResponsiveLayout,
  mockSafeAreaInsets,
  mockSelectorHook,
  mockSeparator,
  mockSettingsHeader,
  mockSettingsRow,
  mockSettingsSection,
  mockSettingsToggleRow,
  mockSimpleSlider,
  mockUseI18n,
  mockPicker,
  resetMockPicker,
} from "../testUtils";

const mockSettingsState = {
  defaultStretch: "zscale",
  defaultColormap: "viridis",
  setDefaultStretch: jest.fn(),
  setDefaultColormap: jest.fn(),
  defaultShowGrid: true,
  defaultShowCrosshair: false,
  defaultShowPixelInfo: true,
  defaultShowMinimap: false,
  setDefaultShowGrid: jest.fn(),
  setDefaultShowCrosshair: jest.fn(),
  setDefaultShowPixelInfo: jest.fn(),
  setDefaultShowMinimap: jest.fn(),
  defaultBlackPoint: 0.1,
  defaultWhitePoint: 0.9,
  defaultGamma: 1.2,
  setDefaultBlackPoint: jest.fn(),
  setDefaultWhitePoint: jest.fn(),
  setDefaultGamma: jest.fn(),
  gridColor: "#64c8ff",
  gridOpacity: 0.5,
  crosshairColor: "#ffffff",
  crosshairOpacity: 0.7,
  setGridColor: jest.fn(),
  setGridOpacity: jest.fn(),
  setCrosshairColor: jest.fn(),
  setCrosshairOpacity: jest.fn(),
  canvasMinScale: 1,
  canvasMaxScale: 8,
  canvasDoubleTapScale: 2,
  canvasPinchSensitivity: 1.1,
  canvasPinchOverzoomFactor: 1.3,
  canvasPanRubberBandFactor: 0.4,
  canvasWheelZoomSensitivity: 0.002,
  setCanvasMinScale: jest.fn(),
  setCanvasMaxScale: jest.fn(),
  setCanvasDoubleTapScale: jest.fn(),
  setCanvasPinchSensitivity: jest.fn(),
  setCanvasPinchOverzoomFactor: jest.fn(),
  setCanvasPanRubberBandFactor: jest.fn(),
  setCanvasWheelZoomSensitivity: jest.fn(),
  defaultHistogramMode: "log",
  histogramHeight: 120,
  pixelInfoDecimalPlaces: 3,
  setDefaultHistogramMode: jest.fn(),
  setHistogramHeight: jest.fn(),
  setPixelInfoDecimalPlaces: jest.fn(),
};

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("../testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("../testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("../testUtils").mockSafeAreaInsets(),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("../testUtils").mockSelectorHook(mockSettingsState)(selector),
}));

jest.mock("../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => require("../testUtils").mockPicker,
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("../testUtils").mockHaptics(),
}));

jest.mock("../../../components/settings", () => {
  const { mockSettingsHeader: header, mockSettingsSection: section } = require("../testUtils");
  return {
    SettingsHeader: header,
    SettingsSection: section,
  };
});

jest.mock("../../../components/common/SettingsRow", () => ({
  SettingsRow: require("../testUtils").mockSettingsRow,
}));

jest.mock("../../../components/common/SettingsToggleRow", () => ({
  SettingsToggleRow: require("../testUtils").mockSettingsToggleRow,
}));

jest.mock("../../../components/common/SimpleSlider", () => ({
  SimpleSlider: require("../testUtils").mockSimpleSlider,
}));

jest.mock("../../../components/common/OptionPickerModal", () => ({
  OptionPickerModal: require("../testUtils").mockOptionPickerModal,
}));

jest.mock("heroui-native", () => {
  const {
    mockInput: mockInputField,
    mockSeparator: mockSeparatorComponent,
  } = require("../testUtils");
  return {
    Separator: mockSeparatorComponent,
    Input: mockInputField,
  };
});

describe("settings/viewer.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMockPicker();
  });

  it("renders the viewer settings screen with current labels", () => {
    render(<Screen />);

    expect(screen.getByTestId("e2e-screen-settings__viewer")).toBeTruthy();
    expect(screen.getByText("viewer.stretchZscale")).toBeTruthy();
    expect(screen.getByText("viewer.colormapViridis")).toBeTruthy();
  });

  it("opens the stretch picker from the settings row", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__viewer-open-stretch"));

    expect(mockPicker.openPicker).toHaveBeenCalledWith("stretch");
  });

  it("updates overlay toggles through the shared toggle rows", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("settings-toggle-settings.defaultShowGrid"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.defaultShowMinimap"));

    expect(mockSettingsState.setDefaultShowGrid).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setDefaultShowMinimap).toHaveBeenCalledWith(true);
  });

  it("renders and applies histogram picker selections", () => {
    mockPicker.activePicker = "histogramMode";

    render(<Screen />);

    fireEvent.press(screen.getByTestId("picker-option-settings.defaultHistogramMode-cdf"));

    expect(mockSettingsState.setDefaultHistogramMode).toHaveBeenCalledWith("cdf");
  });
});
