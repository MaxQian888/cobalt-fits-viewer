import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../index";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => ({
    contentPaddingTop: 0,
    horizontalPadding: 16,
    isLandscapeTablet: false,
  }),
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

describe("settings/index.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows the settings empty state when search has no matches", () => {
    render(<Screen />);

    fireEvent.changeText(screen.getByTestId("e2e-action-settings__index-search"), "no-match-value");

    expect(screen.getByTestId("e2e-state-settings__index-no-results")).toBeTruthy();
  });

  it("navigates to the matching settings category after filtering", () => {
    render(<Screen />);

    fireEvent.changeText(screen.getByTestId("e2e-action-settings__index-search"), "backup");
    fireEvent.press(screen.getByTestId("e2e-action-settings__index-open-storage"));

    expect(mockPush).toHaveBeenCalledWith("/settings/storage");
  });
});
