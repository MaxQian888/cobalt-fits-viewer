import React from "react";
import { act, render, screen } from "@testing-library/react-native";
import AppearanceSettingsScreen from "../appearance";
import { DEFAULT_CUSTOM_THEME_COLORS } from "../../../lib/theme/presets";

const mockSettingsState = {
  // Display settings
  language: "en" as const,
  theme: "light" as const,
  orientationLock: "default" as const,
  setLanguage: jest.fn(),
  setTheme: jest.fn(),
  setOrientationLock: jest.fn(),

  // Theme customization
  themeColorMode: "custom" as const,
  accentColor: null as "blue" | null,
  activePreset: "default" as const,
  customThemeColors: DEFAULT_CUSTOM_THEME_COLORS,
  setThemeColorMode: jest.fn(),
  setAccentColor: jest.fn(),
  setActivePreset: jest.fn(),
  setCustomThemeLinked: jest.fn(),
  setCustomThemeToken: jest.fn(),
  previewCustomThemeColors: jest.fn(),
  rollbackThemePreview: jest.fn(),
  resetStyle: jest.fn(),

  // Component style
  radiusPreset: "default" as const,
  setRadiusPreset: jest.fn(),
  borderWidthPreset: "thin" as const,
  setBorderWidthPreset: jest.fn(),
  fieldBorderWidthPreset: "none" as const,
  setFieldBorderWidthPreset: jest.fn(),
  disabledOpacityPreset: "default" as const,
  setDisabledOpacityPreset: jest.fn(),

  // Font settings
  fontFamily: "system" as const,
  monoFontFamily: "system-mono" as const,
  setFontFamily: jest.fn(),
  setMonoFontFamily: jest.fn(),
};

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    selector(mockSettingsState),
}));

jest.mock("../../../stores/app/useSavedThemesStore", () => ({
  MAX_SAVED_THEMES: 8,
  useSavedThemesStore: (selector: (state: unknown) => unknown) =>
    selector({
      themes: [],
      saveTheme: jest.fn(),
      deleteTheme: jest.fn(),
    }),
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => ({ contentPaddingTop: 0, horizontalPadding: 0 }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => ({
    selection: jest.fn(),
    impact: jest.fn(),
    notify: jest.fn(),
  }),
}));

jest.mock("../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => ({
    activePicker: null,
    openPicker: jest.fn(),
    closePicker: jest.fn(),
  }),
}));

jest.mock("../../../components/common/FontProvider", () => ({
  useFontFamily: () => ({
    getFontFamily: () => "System",
  }),
}));

jest.mock("../../../components/settings", () => {
  const React = require("react");
  const { View, Text } = require("react-native");
  return {
    SettingsHeader: ({ title }: { title: string }) => React.createElement(Text, null, title),
    SettingsSection: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(View, null, children),
  };
});

jest.mock("../../../components/common/SettingsRow", () => {
  const React = require("react");
  const { View, Text } = require("react-native");
  return {
    SettingsRow: ({ label, value }: { label: string; value?: string }) =>
      React.createElement(View, null, React.createElement(Text, null, `${label}:${value ?? ""}`)),
  };
});

jest.mock("../../../components/common/SettingsToggleRow", () => ({
  SettingsToggleRow: () => null,
}));

jest.mock("../../../components/common/OptionPickerModal", () => ({
  OptionPickerModal: () => null,
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("expo-haptics", () => ({
  NotificationFeedbackType: { Warning: "warning", Success: "success" },
}));

jest.mock("expo-clipboard", () => ({
  getStringAsync: jest.fn().mockResolvedValue("{}"),
}));

jest.mock("heroui-native", () => {
  const ReactLib = require("react");
  const { View: RNView, Text: RNText, TextInput } = require("react-native");

  const createComponent =
    (testID: string) =>
    ({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) =>
      ReactLib.createElement(RNView, { testID, ...props }, children);

  type MockComponentProps = { children?: React.ReactNode } & Record<string, unknown>;

  const Button = createComponent("button") as React.ComponentType<MockComponentProps> & {
    Label: React.ComponentType<MockComponentProps>;
  };
  Button.Label = ({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) =>
    ReactLib.createElement(RNText, props, children);

  const Card = createComponent("card") as React.ComponentType<MockComponentProps> & {
    Body: React.ComponentType<MockComponentProps>;
  };
  Card.Body = createComponent("card-body");

  const Chip = createComponent("chip") as React.ComponentType<MockComponentProps>;

  const Accordion = createComponent("accordion") as React.ComponentType<MockComponentProps> & {
    Item: React.ComponentType<MockComponentProps>;
    Trigger: React.ComponentType<MockComponentProps>;
    Content: React.ComponentType<MockComponentProps>;
    Indicator: React.ComponentType<MockComponentProps>;
  };
  Accordion.Item = createComponent("accordion-item");
  Accordion.Trigger = createComponent("accordion-trigger");
  Accordion.Content = createComponent("accordion-content");
  Accordion.Indicator = createComponent("accordion-indicator");

  const Input = ({
    testID,
    value,
    placeholder,
    onChangeText,
  }: {
    testID?: string;
    value?: string;
    placeholder?: string;
    onChangeText?: (v: string) => void;
  }) => ReactLib.createElement(TextInput, { testID, value, placeholder, onChangeText });

  const Switch = createComponent("switch") as React.ComponentType<MockComponentProps>;

  return {
    Accordion,
    Button,
    Card,
    Chip,
    Input,
    PressableFeedback: createComponent("pressable-feedback"),
    Separator: createComponent("separator"),
    Switch,
    useThemeColor: (keys: string[] | string) =>
      Array.isArray(keys) ? keys.map(() => "#000000") : "#000000",
  };
});

describe("AppearanceSettingsScreen — custom theme live preview", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("renders disabled-state preview examples", () => {
    render(<AppearanceSettingsScreen />);

    expect(screen.getByTestId("e2e-preview-settings__appearance-disabled-button")).toBeTruthy();
    expect(screen.getByTestId("e2e-preview-settings__appearance-disabled-switch")).toBeTruthy();
  });

  it("previews draft edits when live preview is enabled and rolls back when disabled/unmounted", () => {
    const { unmount } = render(<AppearanceSettingsScreen />);

    const toggle = screen.getByTestId("e2e-toggle-settings__appearance-live-preview");
    act(() => toggle.props.onSelectedChange(true));

    const bgInput = screen.getByTestId("e2e-input-settings__appearance-custom-light-background");
    act(() => bgInput.props.onChangeText("#112233"));
    act(() => {
      jest.advanceTimersByTime(350);
    });

    expect(mockSettingsState.previewCustomThemeColors).toHaveBeenCalled();

    act(() => toggle.props.onSelectedChange(false));
    expect(mockSettingsState.rollbackThemePreview).toHaveBeenCalled();

    mockSettingsState.rollbackThemePreview.mockClear();
    act(() => toggle.props.onSelectedChange(true));
    unmount();
    expect(mockSettingsState.rollbackThemePreview).toHaveBeenCalled();
  });

  it("force-disables live preview when leaving custom mode", () => {
    const { rerender } = render(<AppearanceSettingsScreen />);

    const toggle = screen.getByTestId("e2e-toggle-settings__appearance-live-preview");
    act(() => toggle.props.onSelectedChange(true));

    (mockSettingsState as { themeColorMode: string }).themeColorMode = "preset";
    rerender(<AppearanceSettingsScreen />);

    expect(mockSettingsState.rollbackThemePreview).toHaveBeenCalled();
    (mockSettingsState as { themeColorMode: string }).themeColorMode = "custom";
  });
});
