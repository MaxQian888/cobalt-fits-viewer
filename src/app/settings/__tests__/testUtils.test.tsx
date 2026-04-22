import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  mockPicker,
  mockRouter,
  mockSelectorHook,
  mockSettingsRow,
  mockSettingsSection,
  mockSettingsToggleRow,
  resetMockPicker,
  resetMockRouter,
} from "../testUtils";

describe("settings/testUtils", () => {
  it("mockSelectorHook returns selector results from the provided state", () => {
    const selector = mockSelectorHook({ value: 42, label: "ok" });
    expect(selector((state) => state.value)).toBe(42);
    expect(selector((state) => state.label)).toBe("ok");
  });

  it("reset helpers clear accumulated router and picker state", () => {
    mockRouter.push("a");
    mockRouter.replace("b");
    mockRouter.back();
    mockPicker.openPicker("theme");

    resetMockRouter();
    resetMockPicker();

    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(mockPicker.activePicker).toBeNull();
  });

  it("mock settings UI helpers render interactive rows and sections", () => {
    const onPress = jest.fn();
    const onToggle = jest.fn();
    const onReset = jest.fn();

    render(
      <>
        {mockSettingsSection({
          title: "General",
          onReset,
          children: mockSettingsRow({ label: "Language", value: "en", onPress }),
        })}
        {mockSettingsToggleRow({
          label: "Auto backup",
          isSelected: false,
          onSelectedChange: onToggle,
        })}
      </>,
    );

    fireEvent.press(screen.getByTestId("settings-row-Language"));
    fireEvent.press(screen.getByTestId("settings-toggle-Auto backup"));
    fireEvent.press(screen.getByTestId("reset-General"));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith(true);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
