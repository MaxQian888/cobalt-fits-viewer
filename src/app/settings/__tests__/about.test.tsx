import React from "react";
import { Alert } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../about";

const mockSettingsState = {
  resetToDefaults: jest.fn(),
  hapticsEnabled: true,
  confirmDestructiveActions: false,
  autoCheckUpdates: true,
  logMinLevel: "info",
  logMaxEntries: 2000,
  logConsoleOutput: false,
  logPersistEnabled: true,
  setHapticsEnabled: jest.fn(),
  setConfirmDestructiveActions: jest.fn(),
  setAutoCheckUpdates: jest.fn(),
  setLogMinLevel: jest.fn(),
  setLogMaxEntries: jest.fn(),
  setLogConsoleOutput: jest.fn(),
  setLogPersistEnabled: jest.fn(),
};

const mockOnboardingState = {
  resetOnboarding: jest.fn(),
  resetTooltipGuide: jest.fn(),
};

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("./testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("./testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("./testUtils").mockSafeAreaInsets(),
}));

jest.mock("expo-haptics", () => ({
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
  },
}));

const mockPush = jest.fn();
const mockOpenURL = jest.fn((..._args: unknown[]) => Promise.resolve());

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("expo-linking", () => ({
  openURL: (...args: unknown[]) => mockOpenURL(...args),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("./testUtils").mockSelectorHook(mockSettingsState)(selector),
}));

jest.mock("../../../stores/app/useOnboardingStore", () => ({
  useOnboardingStore: (selector: (state: typeof mockOnboardingState) => unknown) =>
    require("./testUtils").mockSelectorHook(mockOnboardingState)(selector),
}));

jest.mock("../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => require("./testUtils").mockPicker,
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("./testUtils").mockHaptics(),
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

jest.mock("../../../components/common/UpdateChecker", () => ({
  UpdateChecker: () => {
    const { Text } = require("react-native");
    return <Text testID="update-checker">update-checker</Text>;
  },
}));

jest.mock("../../../components/common/SystemInfoCard", () => ({
  SystemInfoCard: () => {
    const { Text } = require("react-native");
    return <Text>system-info</Text>;
  },
}));

jest.mock("../../../components/common/LogViewer", () => ({
  LogViewer: () => {
    const { Text } = require("react-native");
    return <Text>log-viewer</Text>;
  },
}));

jest.mock("heroui-native", () => {
  const { mockButton: button, mockSeparator: separator } = require("./testUtils");
  return {
    Button: button,
    Separator: separator,
  };
});

describe("settings/about.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    require("./testUtils").resetMockPicker();
    mockSettingsState.confirmDestructiveActions = false;
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders the about screen and applies log level picker selections", () => {
    require("./testUtils").mockPicker.activePicker = "logLevel";

    render(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-logs.logMinLevel-warn"));

    expect(screen.getByTestId("e2e-screen-settings__about")).toBeTruthy();
    expect(mockSettingsState.setLogMinLevel).toHaveBeenCalledWith("warn");
  });

  it("applies log max entries picker selections", () => {
    require("./testUtils").mockPicker.activePicker = "logMaxEntries";

    render(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-logs.logMaxEntries-5000"));

    expect(mockSettingsState.setLogMaxEntries).toHaveBeenCalledWith(5000);
  });

  it("resets all settings immediately when destructive confirmation is disabled", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__about-reset-all"));

    expect(mockSettingsState.resetToDefaults).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith("common.success", "settings.resetAllDone");
  });

  it("shows a confirmation dialog before resetting all settings when confirmations are enabled", () => {
    mockSettingsState.confirmDestructiveActions = true;

    render(<Screen />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__about-reset-all"));

    const buttons = (Alert.alert as jest.Mock).mock.calls[0]?.[2] as Array<{
      onPress?: () => void;
    }>;

    expect(Alert.alert).toHaveBeenCalledWith(
      "settings.resetAll",
      "settings.resetAllConfirm",
      expect.any(Array),
    );

    buttons[1]?.onPress?.();

    expect(mockSettingsState.resetToDefaults).toHaveBeenCalledTimes(1);
  });

  it("resets onboarding after the restart guide confirmation", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__about-restart-guide"));

    const buttons = (Alert.alert as jest.Mock).mock.calls[0]?.[2] as Array<{
      onPress?: () => void;
    }>;
    buttons[1]?.onPress?.();

    expect(mockOnboardingState.resetOnboarding).toHaveBeenCalledTimes(1);
  });

  it("resets tooltip guide directly and updates common toggles", () => {
    render(<Screen />);

    fireEvent.press(screen.getByLabelText("onboarding.restartTooltipGuide"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.hapticsEnabled"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.confirmDestructiveActions"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.autoCheckUpdates"));
    fireEvent.press(screen.getByTestId("settings-toggle-logs.logConsoleOutput"));
    fireEvent.press(screen.getByTestId("settings-toggle-logs.logPersistEnabled"));

    expect(mockOnboardingState.resetTooltipGuide).toHaveBeenCalledTimes(1);
    expect(mockSettingsState.setHapticsEnabled).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setConfirmDestructiveActions).toHaveBeenCalledWith(true);
    expect(mockSettingsState.setAutoCheckUpdates).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setLogConsoleOutput).toHaveBeenCalledWith(true);
    expect(mockSettingsState.setLogPersistEnabled).toHaveBeenCalledWith(false);
  });

  it("opens the changelog releases page", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__about-open-changelog"));

    expect(mockOpenURL).toHaveBeenCalledWith(
      "https://github.com/ElementAstro/cobalt-fits-viewer/releases",
    );
  });

  it("navigates to the licenses screen", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__about-open-licenses"));

    expect(mockPush).toHaveBeenCalledWith("/settings/licenses");
  });
});
