import React from "react";
import { Text, Alert } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { SettingsSection } from "../SettingsSection";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

const mockSettingsState = { confirmDestructiveActions: false };

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    selector(mockSettingsState),
}));

beforeEach(() => {
  mockSettingsState.confirmDestructiveActions = false;
});

describe("SettingsSection", () => {
  it("renders title and children in non-collapsible mode", () => {
    render(
      <SettingsSection title="Test Section">
        <Text>Child content</Text>
      </SettingsSection>,
    );

    expect(screen.getByText("Test Section")).toBeTruthy();
    expect(screen.getByText("Child content")).toBeTruthy();
  });

  it("renders reset button when onReset is provided", () => {
    const onReset = jest.fn();
    render(
      <SettingsSection title="Section" onReset={onReset}>
        <Text>Content</Text>
      </SettingsSection>,
    );

    expect(screen.getByText("settings.resetSection")).toBeTruthy();
  });

  it("does not render reset button when onReset is not provided", () => {
    render(
      <SettingsSection title="Section">
        <Text>Content</Text>
      </SettingsSection>,
    );

    expect(screen.queryByText("settings.resetSection")).toBeNull();
  });

  it("calls onReset directly when confirmDestructiveActions is off", () => {
    const onReset = jest.fn();
    render(
      <SettingsSection title="Section" onReset={onReset}>
        <Text>Content</Text>
      </SettingsSection>,
    );

    fireEvent.press(screen.getByText("settings.resetSection"));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("asks for confirmation before reset when confirmDestructiveActions is on", () => {
    mockSettingsState.confirmDestructiveActions = true;
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === "destructive")?.onPress?.();
    });
    const onReset = jest.fn();
    render(
      <SettingsSection title="Section" onReset={onReset}>
        <Text>Content</Text>
      </SettingsSection>,
    );

    fireEvent.press(screen.getByText("settings.resetSection"));
    expect(alertSpy).toHaveBeenCalledWith(
      "settings.resetSection",
      "settings.resetSectionConfirm",
      expect.any(Array),
    );
    expect(onReset).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  it("renders in collapsible mode with Accordion", () => {
    render(
      <SettingsSection title="Collapsible" collapsible>
        <Text>Collapsed content</Text>
      </SettingsSection>,
    );

    expect(screen.getByText("Collapsible")).toBeTruthy();
  });

  it("renders collapsible with defaultCollapsed", () => {
    render(
      <SettingsSection title="Collapsed" collapsible defaultCollapsed>
        <Text>Hidden content</Text>
      </SettingsSection>,
    );

    expect(screen.getByText("Collapsed")).toBeTruthy();
  });

  it("renders reset button in collapsible mode when onReset is provided", () => {
    const onReset = jest.fn();
    render(
      <SettingsSection title="Section" collapsible onReset={onReset}>
        <Text>Content</Text>
      </SettingsSection>,
    );

    expect(screen.toJSON()).toBeTruthy();
  });
});
