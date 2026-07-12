import React from "react";
import { Alert, Share } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import AppearanceSettingsScreen from "../appearance";
import { DEFAULT_CUSTOM_THEME_COLORS } from "../../../lib/theme/presets";
import * as themePresets from "../../../lib/theme/presets";

const mockSettingsState = {
  language: "en" as "en" | "zh",
  confirmDestructiveActions: false,
  theme: "system" as "light" | "dark" | "system",
  orientationLock: "landscape" as "default" | "portrait" | "landscape",
  setLanguage: jest.fn(),
  setTheme: jest.fn(),
  setOrientationLock: jest.fn(),
  themeColorMode: "preset" as "preset" | "accent" | "custom",
  accentColor: "blue" as "blue" | null,
  activePreset: "default" as string,
  customThemeColors: DEFAULT_CUSTOM_THEME_COLORS,
  setThemeColorMode: jest.fn(),
  setAccentColor: jest.fn(),
  setActivePreset: jest.fn(),
  setCustomThemeLinked: jest.fn(),
  setCustomThemeToken: jest.fn(),
  previewCustomThemeColors: jest.fn(),
  rollbackThemePreview: jest.fn(),
  resetStyle: jest.fn(),
  radiusPreset: "default" as string,
  setRadiusPreset: jest.fn(),
  borderWidthPreset: "thin" as string,
  setBorderWidthPreset: jest.fn(),
  fieldBorderWidthPreset: "none" as string,
  setFieldBorderWidthPreset: jest.fn(),
  disabledOpacityPreset: "default" as string,
  setDisabledOpacityPreset: jest.fn(),
  fontFamily: "inter" as string,
  monoFontFamily: "jetbrains-mono" as string,
  setFontFamily: jest.fn(),
  setMonoFontFamily: jest.fn(),
};

function getRequiredChild<T>(node: { children: Array<string | T> }, index: number): T {
  const child = node.children[index];
  expect(typeof child).not.toBe("string");
  if (typeof child === "string") {
    throw new Error(`Expected non-string child at index ${index}`);
  }
  return child;
}

const mockSavedThemesState = {
  themes: [] as Array<{ name: string; colors: typeof DEFAULT_CUSTOM_THEME_COLORS }>,
  saveTheme: jest.fn(() => true),
  deleteTheme: jest.fn(),
};

const mockClipboardGetStringAsync = jest.fn();
const mockNotify = jest.fn();

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("./testUtils").mockSelectorHook(mockSettingsState)(selector),
}));

jest.mock("../../../stores/app/useSavedThemesStore", () => ({
  MAX_SAVED_THEMES: 8,
  useSavedThemesStore: (selector: (state: typeof mockSavedThemesState) => unknown) =>
    require("./testUtils").mockSelectorHook(mockSavedThemesState)(selector),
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

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => ({
    selection: jest.fn(),
    impact: jest.fn(),
    notify: mockNotify,
  }),
}));

jest.mock("../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => require("./testUtils").mockPicker,
}));

jest.mock("../../../components/common/FontProvider", () => ({
  useFontFamily: () => ({
    getFontFamily: () => "Inter_400Regular",
  }),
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

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("expo-haptics", () => ({
  NotificationFeedbackType: { Warning: "warning", Success: "success" },
}));

jest.mock("expo-clipboard", () => ({
  getStringAsync: () => mockClipboardGetStringAsync(),
}));

jest.mock("heroui-native", () => {
  const {
    mockAccordion: accordion,
    mockButton: button,
    mockCard: card,
    mockInput: input,
    mockPressableFeedback: pressableFeedback,
    mockSeparator: separator,
    mockSwitch: switchComponent,
  } = require("./testUtils");
  return {
    Accordion: accordion,
    Button: button,
    Card: card,
    Chip: require("./testUtils").mockChip,
    Input: input,
    PressableFeedback: pressableFeedback,
    Separator: separator,
    Switch: switchComponent,
    useThemeColor: (keys: string[] | string) =>
      Array.isArray(keys)
        ? [
            "#ffffff",
            "#111827",
            "#f8fafc",
            "#0f172a",
            "#4f6bed",
            "#22c55e",
            "#f59e0b",
            "#ef4444",
            "#6b7280",
          ]
        : "#6b7280",
  };
});

describe("settings/appearance.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    require("./testUtils").resetMockPicker();
    mockSettingsState.language = "en";
    mockSettingsState.confirmDestructiveActions = false;
    mockSettingsState.theme = "system";
    mockSettingsState.orientationLock = "landscape";
    mockSettingsState.themeColorMode = "preset";
    mockSettingsState.accentColor = "blue";
    mockSettingsState.activePreset = "default";
    mockSettingsState.radiusPreset = "default";
    mockSettingsState.borderWidthPreset = "thin";
    mockSettingsState.fieldBorderWidthPreset = "none";
    mockSettingsState.disabledOpacityPreset = "default";
    mockSettingsState.fontFamily = "inter";
    mockSettingsState.monoFontFamily = "jetbrains-mono";
    mockSettingsState.customThemeColors = DEFAULT_CUSTOM_THEME_COLORS;
    mockSavedThemesState.themes = [];
    mockSavedThemesState.saveTheme.mockReturnValue(true);
    mockNotify.mockReset();
    mockClipboardGetStringAsync.mockResolvedValue(
      JSON.stringify({
        version: 2,
        colors: {
          linked: true,
          light: { accent: "#123456", background: "#fefefe", surface: "#ffffff" },
          dark: { accent: "#654321", background: "#111111", surface: "#121212" },
        },
      }),
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("renders the appearance screen and applies language picker selections", () => {
    require("./testUtils").mockPicker.activePicker = "language";

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__appearance-open-language"));
    fireEvent.press(screen.getByTestId("picker-option-settings.language-zh"));

    expect(screen.getByTestId("e2e-screen-settings__appearance")).toBeTruthy();
    expect(mockSettingsState.setLanguage).toHaveBeenCalledWith("zh");
  });

  it("renders alternate display labels and hides font preview for the system font", () => {
    mockSettingsState.language = "zh";
    mockSettingsState.theme = "dark";
    mockSettingsState.orientationLock = "portrait";
    mockSettingsState.fontFamily = "system";

    render(<AppearanceSettingsScreen />);

    expect(screen.getByText("settings.languageChinese")).toBeTruthy();
    expect(screen.getByText("settings.darkMode")).toBeTruthy();
    expect(screen.getByText("settings.orientationPortrait")).toBeTruthy();
    expect(screen.queryByText("settings.fontPreview")).toBeNull();
  });

  it("opens the remaining display pickers and applies their selections", () => {
    require("./testUtils").mockPicker.activePicker = "theme";

    const { rerender } = render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__appearance-open-theme"));
    fireEvent.press(screen.getByTestId("picker-option-settings.theme-light"));

    require("./testUtils").mockPicker.activePicker = "fontFamily";
    rerender(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.fontFamily"));
    fireEvent.press(screen.getByTestId("picker-option-settings.fontFamily-space-grotesk"));

    require("./testUtils").mockPicker.activePicker = "monoFont";
    rerender(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.monoFont"));
    fireEvent.press(screen.getByTestId("picker-option-settings.monoFont-system-mono"));

    require("./testUtils").mockPicker.activePicker = "orientation";
    rerender(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.orientation"));
    fireEvent.press(screen.getByTestId("picker-option-settings.orientation-default"));

    require("./testUtils").mockPicker.activePicker = "themeColorMode";
    rerender(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.themeColorMode"));
    fireEvent.press(screen.getByTestId("picker-option-settings.themeColorMode-accent"));

    expect(mockSettingsState.setTheme).toHaveBeenCalledWith("light");
    expect(mockSettingsState.setFontFamily).toHaveBeenCalledWith("space-grotesk");
    expect(mockSettingsState.setMonoFontFamily).toHaveBeenCalledWith("system-mono");
    expect(mockSettingsState.setOrientationLock).toHaveBeenCalledWith("default");
    expect(mockSettingsState.setThemeColorMode).toHaveBeenCalledWith("accent");
  });

  it("resets style and updates preset-mode style controls", () => {
    mockSettingsState.themeColorMode = "preset";

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByText("settings.resetStyle").parent!);
    fireEvent.press(screen.getByTestId("Ocean"));
    fireEvent.press(screen.getByTestId("Square"));
    fireEvent.press(screen.getByTestId("Visible"));

    expect(mockSettingsState.resetStyle).toHaveBeenCalledTimes(1);
    expect(mockSettingsState.setActivePreset).toHaveBeenCalledWith("ocean");
    expect(mockSettingsState.setRadiusPreset).toHaveBeenCalledWith("none");
    expect(mockSettingsState.setDisabledOpacityPreset).toHaveBeenCalledWith("visible");
  });

  it("updates accent-mode selections", () => {
    mockSettingsState.themeColorMode = "accent";
    mockSettingsState.accentColor = "blue";

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByTestId("Blue"));
    fireEvent.press(screen.getByTestId("Green"));

    // Tapping the already-active accent is a no-op (must not exit accent mode).
    expect(mockSettingsState.setAccentColor).not.toHaveBeenCalledWith(null);
    expect(mockSettingsState.setAccentColor).toHaveBeenCalledWith("green");
    expect(mockSettingsState.setAccentColor).toHaveBeenCalledTimes(1);
  });

  it("updates border width presets in preset mode", () => {
    mockSettingsState.themeColorMode = "preset";

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getAllByTestId("Medium")[0]);
    fireEvent.press(screen.getAllByTestId("Medium")[1]);

    expect(mockSettingsState.setBorderWidthPreset).toHaveBeenCalledWith("medium");
    expect(mockSettingsState.setFieldBorderWidthPreset).toHaveBeenCalledWith("medium");
  });

  it("applies custom theme templates and confirms custom token edits", () => {
    mockSettingsState.themeColorMode = "custom";

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByText("Astro Red").parent!);
    fireEvent.changeText(
      screen.getByTestId("e2e-input-settings__appearance-custom-light-background"),
      "#112233",
    );
    fireEvent.press(screen.getAllByText("common.confirm")[0].parent!);

    expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalled();
    expect(mockSettingsState.setCustomThemeLinked).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalledWith(
      "background",
      "#112233",
      "light",
    );
  });

  it("handles empty optional tokens, invalid custom token input, and swatch application", () => {
    mockSettingsState.themeColorMode = "custom";

    render(<AppearanceSettingsScreen />);

    fireEvent.changeText(
      screen.getByTestId("e2e-input-settings__appearance-custom-light-background"),
      "",
    );
    fireEvent.press(screen.getAllByText("common.confirm")[0].parent!);

    fireEvent.changeText(
      screen.getByTestId("e2e-input-settings__appearance-custom-light-background"),
      "invalid",
    );
    fireEvent.press(screen.getAllByText("common.confirm")[0].parent!);

    fireEvent.press(screen.getAllByTestId("#FFFFFF")[0]);

    expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalledWith("background", "", "light");
    expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalledWith(
      "background",
      "#FFFFFF",
      "light",
    );
  });

  it("shows warning feedback when apply-time token validation fails", () => {
    mockSettingsState.themeColorMode = "custom";
    const originalNormalize = themePresets.normalizeHexColor;
    let invalidCallCount = 0;
    jest.spyOn(themePresets, "normalizeHexColor").mockImplementation((value: unknown) => {
      if (typeof value === "string" && value.toLowerCase() === "invalid") {
        invalidCallCount += 1;
        return invalidCallCount === 1 ? "#ABCDEF" : null;
      }
      return originalNormalize(value);
    });

    render(<AppearanceSettingsScreen />);
    fireEvent.changeText(
      screen.getByTestId("e2e-input-settings__appearance-custom-light-accent"),
      "invalid",
    );
    fireEvent.press(screen.getAllByText("common.confirm")[2].parent!);

    expect(mockNotify).toHaveBeenCalledWith("warning");
  });

  it("exports and imports custom themes", async () => {
    mockSettingsState.themeColorMode = "custom";

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByText("common.export").parent!);
    fireEvent.press(screen.getByText("common.import").parent!);

    await waitFor(() => {
      expect(Share.share).toHaveBeenCalled();
      expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalledWith(
        "accent",
        "#123456",
        "light",
      );
      expect(mockSettingsState.setCustomThemeLinked).toHaveBeenCalledWith(true);
    });
  });

  it("shows an alert when imported custom theme JSON is invalid", async () => {
    mockSettingsState.themeColorMode = "custom";
    mockClipboardGetStringAsync.mockResolvedValueOnce("{ invalid");

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByText("common.import").parent!);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith("common.error", "settings.invalidHexHint");
    });
  });

  it("saves, loads, and deletes saved themes", async () => {
    mockSettingsState.themeColorMode = "custom";
    mockSavedThemesState.themes = [
      {
        name: "Nebula",
        colors: DEFAULT_CUSTOM_THEME_COLORS,
      },
    ];

    render(<AppearanceSettingsScreen />);
    fireEvent.changeText(
      screen.getByPlaceholderText("settings.savedThemeNamePlaceholder"),
      "Aurora",
    );
    fireEvent.press(screen.getByText("settings.savedThemeSave").parent!);
    fireEvent.press(screen.getByText("settings.savedThemeLoad").parent!);
    fireEvent.press(getRequiredChild(screen.getAllByText("Nebula")[0].parent!.parent!, 3));

    await act(async () => {
      jest.advanceTimersByTime(10);
    });

    expect(screen.getByText("settings.fontPreview")).toBeTruthy();
    expect(mockSavedThemesState.saveTheme).toHaveBeenCalledWith(
      "Aurora",
      DEFAULT_CUSTOM_THEME_COLORS,
    );
    expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalled();
    expect(mockSavedThemesState.deleteTheme).toHaveBeenCalledWith("Nebula");
  });

  it("shows an alert when saving a theme fails and loads unlinked saved theme colors", () => {
    mockSettingsState.themeColorMode = "custom";
    mockSavedThemesState.saveTheme.mockReturnValue(false);
    mockSavedThemesState.themes = [
      {
        name: "Unlinked",
        colors: {
          ...DEFAULT_CUSTOM_THEME_COLORS,
          linked: false,
          dark: {
            ...DEFAULT_CUSTOM_THEME_COLORS.dark,
            accent: "#abcdef",
          },
        },
      },
    ];

    render(<AppearanceSettingsScreen />);
    fireEvent.changeText(screen.getByPlaceholderText("settings.savedThemeNamePlaceholder"), "Full");
    fireEvent.press(screen.getByText("settings.savedThemeSave").parent!);
    fireEvent.press(screen.getByText("settings.savedThemeLoad").parent!);

    expect(Alert.alert).toHaveBeenCalledWith("common.error", "settings.savedThemeFull");
    expect(mockSettingsState.setCustomThemeToken).toHaveBeenCalledWith("accent", "#abcdef", "dark");
  });

  it("ignores whitespace-only saved theme names", () => {
    mockSettingsState.themeColorMode = "custom";

    render(<AppearanceSettingsScreen />);
    fireEvent.changeText(screen.getByPlaceholderText("settings.savedThemeNamePlaceholder"), "   ");
    fireEvent.press(screen.getByText("settings.savedThemeSave").parent!);

    expect(mockSavedThemesState.saveTheme).not.toHaveBeenCalled();
  });

  it("disables saving a new theme at capacity but still allows overwriting an existing one", () => {
    mockSettingsState.themeColorMode = "custom";
    mockSavedThemesState.themes = Array.from({ length: 8 }, (_, i) => ({
      name: `Theme ${i}`,
      colors: DEFAULT_CUSTOM_THEME_COLORS,
    }));

    render(<AppearanceSettingsScreen />);
    fireEvent.changeText(screen.getByPlaceholderText("settings.savedThemeNamePlaceholder"), "New");
    fireEvent.press(screen.getByText("settings.savedThemeSave").parent!);

    expect(mockSavedThemesState.saveTheme).not.toHaveBeenCalled();

    (Alert.alert as jest.Mock).mockImplementation((_t, _m, buttons) => {
      buttons?.[1]?.onPress?.();
    });
    fireEvent.changeText(
      screen.getByPlaceholderText("settings.savedThemeNamePlaceholder"),
      "Theme 3",
    );
    fireEvent.press(screen.getByText("settings.savedThemeSave").parent!);

    expect(mockSavedThemesState.saveTheme).toHaveBeenCalledWith(
      "Theme 3",
      DEFAULT_CUSTOM_THEME_COLORS,
    );
  });

  it("asks for confirmation before overwriting an existing saved theme", () => {
    mockSettingsState.themeColorMode = "custom";
    mockSavedThemesState.themes = [{ name: "Nebula", colors: DEFAULT_CUSTOM_THEME_COLORS }];
    (Alert.alert as jest.Mock).mockImplementation((_t, _m, buttons) => {
      buttons?.[1]?.onPress?.();
    });

    render(<AppearanceSettingsScreen />);
    fireEvent.changeText(
      screen.getByPlaceholderText("settings.savedThemeNamePlaceholder"),
      "Nebula",
    );
    fireEvent.press(screen.getByText("settings.savedThemeSave").parent!);

    expect(Alert.alert).toHaveBeenCalledWith(
      "settings.savedThemeSave",
      'settings.savedThemeOverwriteConfirm:{"name":"Nebula"}',
      expect.any(Array),
    );
    expect(mockSavedThemesState.saveTheme).toHaveBeenCalledWith(
      "Nebula",
      DEFAULT_CUSTOM_THEME_COLORS,
    );
  });

  it("asks for confirmation before deleting a saved theme when confirmations are enabled", () => {
    mockSettingsState.themeColorMode = "custom";
    mockSettingsState.confirmDestructiveActions = true;
    mockSavedThemesState.themes = [{ name: "Nebula", colors: DEFAULT_CUSTOM_THEME_COLORS }];
    (Alert.alert as jest.Mock).mockImplementation((_t, _m, buttons) => {
      buttons?.find((b: { style?: string }) => b.style === "destructive")?.onPress?.();
    });

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getAllByLabelText("common.delete")[0]);

    expect(Alert.alert).toHaveBeenCalledWith(
      "common.delete",
      'settings.savedThemeDeleteConfirm:{"name":"Nebula"}',
      expect.any(Array),
    );
    expect(mockSavedThemesState.deleteTheme).toHaveBeenCalledWith("Nebula");
  });

  it("asks for confirmation before resetting style when confirmations are enabled", () => {
    mockSettingsState.confirmDestructiveActions = true;
    (Alert.alert as jest.Mock).mockImplementation((_t, _m, buttons) => {
      buttons?.find((b: { style?: string }) => b.style === "destructive")?.onPress?.();
    });

    render(<AppearanceSettingsScreen />);
    fireEvent.press(screen.getByText("settings.resetStyle").parent!);

    expect(Alert.alert).toHaveBeenCalledWith(
      "settings.resetStyle",
      "settings.resetSectionConfirm",
      expect.any(Array),
    );
    expect(mockSettingsState.resetStyle).toHaveBeenCalledTimes(1);
  });
});
