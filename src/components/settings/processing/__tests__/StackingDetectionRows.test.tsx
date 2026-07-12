import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StackingDetectionRows } from "../StackingDetectionRows";

const mockSettingsState = {
  stackingDetectSigmaThreshold: 4.5,
  stackingDetectMaxStars: 150,
  stackingDetectMinArea: 3,
  stackingDetectMaxArea: 120,
  stackingDetectBorderMargin: 4,
  stackingDetectSigmaClipIters: 2.4,
  stackingDetectApplyMatchedFilter: true,
  stackingDetectConnectivity: 4,
  stackingBackgroundMeshSize: 32,
  stackingDeblendNLevels: 8,
  stackingDeblendMinContrast: 0.1,
  stackingFilterFwhm: 2.2,
  stackingDetectMinFwhm: 6,
  stackingMaxFwhm: 5,
  stackingMaxEllipticity: 0.4,
  stackingDetectMinSharpness: 1,
  stackingDetectMaxSharpness: -1,
  stackingDetectPeakMax: 5000,
  stackingDetectSnrMin: 3.5,
  setStackingDetectSigmaThreshold: jest.fn(),
  setStackingDetectMaxStars: jest.fn(),
  setStackingDetectMinArea: jest.fn(),
  setStackingDetectMaxArea: jest.fn(),
  setStackingDetectBorderMargin: jest.fn(),
  setStackingDetectSigmaClipIters: jest.fn(),
  setStackingDetectApplyMatchedFilter: jest.fn(),
  setStackingDetectConnectivity: jest.fn(),
  setStackingBackgroundMeshSize: jest.fn(),
  setStackingDeblendNLevels: jest.fn(),
  setStackingDeblendMinContrast: jest.fn(),
  setStackingFilterFwhm: jest.fn(),
  setStackingDetectMinFwhm: jest.fn(),
  setStackingMaxFwhm: jest.fn(),
  setStackingMaxEllipticity: jest.fn(),
  setStackingDetectMinSharpness: jest.fn(),
  setStackingDetectMaxSharpness: jest.fn(),
  setStackingDetectPeakMax: jest.fn(),
  setStackingDetectSnrMin: jest.fn(),
};

jest.mock("../../../../i18n/useI18n", () => ({
  useI18n: () => require("../../../../app/settings/__tests__/testUtils").mockUseI18n(),
}));

jest.mock("../../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("../../../../app/settings/__tests__/testUtils").mockSelectorHook(mockSettingsState)(
      selector,
    ),
}));

jest.mock("../../../common/SettingsRow", () => ({
  SettingsRow: require("../../../../app/settings/__tests__/testUtils").mockSettingsRow,
}));

jest.mock("../../../common/SettingsToggleRow", () => ({
  SettingsToggleRow: require("../../../../app/settings/__tests__/testUtils").mockSettingsToggleRow,
}));

jest.mock("../../../common/SettingsSliderRow", () => ({
  SettingsSliderRow: require("../../../../app/settings/__tests__/testUtils").mockSettingsSliderRow,
}));

jest.mock("../../../common/SimpleSlider", () => ({
  SimpleSlider: require("../../../../app/settings/__tests__/testUtils").mockSimpleSlider,
}));

jest.mock("heroui-native", () => {
  const {
    mockChip: chip,
    mockSeparator: separator,
  } = require("../../../../app/settings/__tests__/testUtils");
  return {
    Chip: chip,
    Separator: separator,
  };
});

describe("StackingDetectionRows", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the stacking detection controls and current values", () => {
    render(<StackingDetectionRows />);

    expect(screen.getByText("settings.stackingDetectSigmaThreshold")).toBeTruthy();
    expect(screen.getByText("settings.stackingDetectConnectivity")).toBeTruthy();
    expect(screen.getByText("settings.stackingDetectPeakMax")).toBeTruthy();
  });

  it("updates toggle, chip, and slider-driven values", () => {
    render(<StackingDetectionRows />);

    fireEvent.press(
      screen.getByTestId("settings-toggle-settings.stackingDetectApplyMatchedFilter"),
    );
    fireEvent.press(screen.getByTestId("chip-8"));
    fireEvent.press(screen.getAllByTestId("simple-slider")[0]);

    expect(mockSettingsState.setStackingDetectApplyMatchedFilter).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setStackingDetectConnectivity).toHaveBeenCalledWith(8);
    expect(mockSettingsState.setStackingDetectSigmaClipIters).toHaveBeenCalledWith(3);
  });

  it("keeps dependent min and max values in sync when the sliders cross", () => {
    render(<StackingDetectionRows />);

    const sliders = screen.getAllByTestId("simple-slider");
    fireEvent.press(sliders[1]);
    fireEvent.press(sliders[3]);

    expect(mockSettingsState.setStackingDetectMinFwhm).toHaveBeenCalledWith(7);
    expect(mockSettingsState.setStackingMaxFwhm).toHaveBeenCalledWith(7);
    expect(mockSettingsState.setStackingDetectMaxSharpness).toHaveBeenCalledWith(0);
    expect(mockSettingsState.setStackingDetectMinSharpness).toHaveBeenCalledWith(0);
  });
});
