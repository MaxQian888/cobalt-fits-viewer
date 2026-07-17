import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ProcessingStackingSection } from "../ProcessingStackingSection";
import { PROFILE_PRESETS } from "../../../../lib/stacking/starDetection";

const mockSettingsState = {
  defaultStackMethod: "sigma",
  defaultSigmaValue: 2.5,
  defaultAlignmentMode: "translation",
  defaultEnableQuality: true,
  stackingDetectionProfile: "balanced",
  stackingUseAnnotatedForAlignment: false,
  stackingRansacMaxIterations: 120,
  stackingAlignmentInlierThreshold: 2.5,
  setDefaultStackMethod: jest.fn(),
  setDefaultSigmaValue: jest.fn(),
  setDefaultAlignmentMode: jest.fn(),
  setDefaultEnableQuality: jest.fn(),
  setStackingDetectionProfile: jest.fn(),
  setStackingUseAnnotatedForAlignment: jest.fn(),
  setStackingRansacMaxIterations: jest.fn(),
  setStackingAlignmentInlierThreshold: jest.fn(),
  applySettingsPatch: jest.fn(),
  resetSection: jest.fn(),
};

jest.mock("../../../../i18n/useI18n", () => ({
  useI18n: () => require("../../../../app/settings/__tests__/testUtils").mockUseI18n(),
}));

jest.mock("../../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("../../../../app/settings/__tests__/testUtils").mockHaptics(),
}));

jest.mock("../../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => require("../../../../app/settings/__tests__/testUtils").mockPicker,
}));

jest.mock("../../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("../../../../app/settings/__tests__/testUtils").mockSelectorHook(mockSettingsState)(
      selector,
    ),
}));

jest.mock("../../SettingsSection", () => ({
  SettingsSection: require("../../../../app/settings/__tests__/testUtils").mockSettingsSection,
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

jest.mock("../../../common/OptionPickerModal", () => ({
  OptionPickerModal: require("../../../../app/settings/__tests__/testUtils").mockOptionPickerModal,
}));

jest.mock("../StackingDetectionRows", () => ({
  StackingDetectionRows: () => {
    const { Text } = require("react-native");
    return <Text testID="stacking-detection-rows">rows</Text>;
  },
}));

jest.mock("heroui-native", () => ({
  Separator: require("../../../../app/settings/__tests__/testUtils").mockSeparator,
}));

describe("ProcessingStackingSection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    require("../../../../app/settings/__tests__/testUtils").resetMockPicker();
  });

  it("renders the stacking section with derived labels and detection rows", () => {
    render(<ProcessingStackingSection />);

    expect(screen.getByText("settings.stackingDefaults")).toBeTruthy();
    expect(screen.getByText("editor.sigmaClip")).toBeTruthy();
    expect(screen.getByText("settings.stackingProfileBalanced")).toBeTruthy();
    expect(screen.getByTestId("stacking-detection-rows")).toBeTruthy();
  });

  it("opens the stack method picker and applies selections", () => {
    const { mockPicker } = require("../../../../app/settings/__tests__/testUtils");
    mockPicker.activePicker = "stackMethod";

    render(<ProcessingStackingSection />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__processing-open-stack-method"));
    fireEvent.press(screen.getByTestId("picker-option-settings.defaultStackMethod-weighted"));

    expect(mockPicker.openPicker).toHaveBeenCalledWith("stackMethod");
    expect(mockSettingsState.setDefaultStackMethod).toHaveBeenCalledWith("weighted");
  });

  it("toggles stacking flags and resets the section", () => {
    render(<ProcessingStackingSection />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__processing-toggle-enable-quality"));
    fireEvent.press(screen.getByTestId("e2e-action-settings__processing-toggle-use-annotated"));
    fireEvent.press(screen.getByTestId("reset-settings.stackingDefaults"));

    expect(mockSettingsState.setDefaultEnableQuality).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setStackingUseAnnotatedForAlignment).toHaveBeenCalledWith(true);
    expect(mockSettingsState.resetSection).toHaveBeenCalledWith("stacking");
  });

  it("applies the selected detection profile's full preset, not just the label", () => {
    require("../../../../app/settings/__tests__/testUtils").mockPicker.activePicker =
      "stackingDetectionProfile";

    render(<ProcessingStackingSection />);
    fireEvent.press(screen.getByTestId("picker-option-settings.stackingDetectionProfile-accurate"));

    const preset = PROFILE_PRESETS.accurate;
    expect(mockSettingsState.applySettingsPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        stackingDetectionProfile: "accurate",
        stackingDetectSigmaThreshold: preset.sigmaThreshold,
        stackingDetectMaxStars: preset.maxStars,
        stackingBackgroundMeshSize: preset.meshSize,
        stackingDetectApplyMatchedFilter: preset.applyMatchedFilter,
        stackingMaxEllipticity: preset.maxEllipticity,
      }),
    );
  });
});
