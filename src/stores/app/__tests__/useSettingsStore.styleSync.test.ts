/**
 * Unit tests for style/theme runtime sync behaviors that are easy to regress:
 * - unitless variables (opacity) must be platform-safe
 * - switching out of custom mode must not leave stale runtime overrides
 * - preview/rollback APIs must not persist changes
 */

import { Platform } from "react-native";
import { Uniwind } from "uniwind";
import { useSettingsStore } from "../useSettingsStore";

jest.mock("uniwind", () => ({
  Uniwind: { setTheme: jest.fn(), updateCSSVariables: jest.fn() },
}));

jest.mock("../../../lib/storage", () => ({
  zustandAsyncStorage: {
    getItem: jest.fn().mockReturnValue(null),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

function getLastVarsCallWithKey(theme: "light" | "dark", key: string) {
  const calls = (Uniwind.updateCSSVariables as jest.Mock).mock.calls.filter(
    (args) =>
      args?.[0] === theme && args?.[1] && (args[1] as Record<string, unknown>)[key] !== undefined,
  );
  return calls.length > 0 ? (calls[calls.length - 1][1] as Record<string, unknown>) : null;
}

describe("useSettingsStore — style sync edge cases", () => {
  beforeEach(() => {
    useSettingsStore.getState().resetToDefaults();
    jest.clearAllMocks();
  });

  it("applies --opacity-disabled as a number on native platforms", () => {
    const origOS = Platform.OS;
    Object.defineProperty(Platform, "OS", { value: "ios", writable: true });

    useSettingsStore.getState().setDisabledOpacityPreset("visible");

    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith(
      "light",
      expect.objectContaining({ "--opacity-disabled": 0.7 }),
    );
    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith(
      "dark",
      expect.objectContaining({ "--opacity-disabled": 0.7 }),
    );

    Object.defineProperty(Platform, "OS", { value: origOS, writable: true });
  });

  it("applies --opacity-disabled as a unitless string on web (no px suffix)", () => {
    const origOS = Platform.OS;
    Object.defineProperty(Platform, "OS", { value: "web", writable: true });

    useSettingsStore.getState().setDisabledOpacityPreset("subtle");

    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith(
      "light",
      expect.objectContaining({ "--opacity-disabled": "0.3" }),
    );
    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith(
      "dark",
      expect.objectContaining({ "--opacity-disabled": "0.3" }),
    );

    Object.defineProperty(Platform, "OS", { value: origOS, writable: true });
  });

  it("clears custom background overrides when switching from custom to preset mode", () => {
    const store = useSettingsStore.getState();

    // Apply a custom background so runtime overrides exist.
    store.setCustomThemeToken("background", "#0F172A", "light");
    store.setCustomThemeToken("surface", "#1E293B", "light");

    // Leave custom mode: MUST restore baseline default background variables.
    store.setThemeColorMode("preset");

    const lastLightBackground = getLastVarsCallWithKey("light", "--background");
    expect(lastLightBackground?.["--background"]).toBe("#F5F5F5");
  });

  it("supports preview + rollback without persisting settings", () => {
    const store = useSettingsStore.getState() as unknown as Record<string, unknown>;

    useSettingsStore.getState().setCustomThemeToken("background", "#0F172A", "light");
    const persisted = useSettingsStore.getState().customThemeColors.light.background;
    expect(persisted).toBe("#0F172A");

    // Preview API must exist.
    expect(typeof store["previewCustomThemeColors"]).toBe("function");
    expect(typeof store["rollbackThemePreview"]).toBe("function");

    const previewColors = {
      ...useSettingsStore.getState().customThemeColors,
      linked: true,
      light: { ...useSettingsStore.getState().customThemeColors.light, background: "#112233" },
      dark: { ...useSettingsStore.getState().customThemeColors.dark, background: "#112233" },
    };

    (store["previewCustomThemeColors"] as (colors: unknown) => void)(previewColors);
    const lastPreviewBg = getLastVarsCallWithKey("light", "--background");
    expect(lastPreviewBg?.["--background"]).toBe("#112233");

    // Persisted state MUST remain unchanged after preview.
    expect(useSettingsStore.getState().customThemeColors.light.background).toBe("#0F172A");

    (store["rollbackThemePreview"] as () => void)();
    const lastRollbackBg = getLastVarsCallWithKey("light", "--background");
    expect(lastRollbackBg?.["--background"]).toBe("#0F172A");
  });
});
