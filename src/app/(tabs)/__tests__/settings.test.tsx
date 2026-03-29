import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../settings";

jest.mock("expo-router", () => ({
  useRouter: () => require("../../settings/testUtils").mockRouter,
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("../../settings/testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("../../settings/testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("../../settings/testUtils").mockSafeAreaInsets(),
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("../../settings/testUtils").mockHaptics(),
}));

describe("(tabs)/settings.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    require("../../settings/testUtils").resetMockRouter();
    require("../../settings/testUtils").setMockResponsiveLayout({
      horizontalPadding: 16,
    });
  });

  it("renders the settings hub route container", () => {
    render(<Screen />);

    expect(screen.getByTestId("e2e-screen-settings__index")).toBeTruthy();
    expect(screen.getByTestId("e2e-action-settings__index-search")).toBeTruthy();
  });

  it("navigates through the hub category actions", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__index-open-appearance"));

    expect(require("../../settings/testUtils").mockRouter.push).toHaveBeenCalledWith(
      "/settings/appearance",
    );
  });
});
