import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../settings";

jest.mock("expo-router", () => ({
  useRouter: () => require("../../settings/__tests__/testUtils").mockRouter,
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("../../settings/__tests__/testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("../../settings/__tests__/testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("../../settings/__tests__/testUtils").mockSafeAreaInsets(),
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("../../settings/__tests__/testUtils").mockHaptics(),
}));

describe("(tabs)/settings.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    require("../../settings/__tests__/testUtils").resetMockRouter();
    require("../../settings/__tests__/testUtils").setMockResponsiveLayout({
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

    expect(require("../../settings/__tests__/testUtils").mockRouter.push).toHaveBeenCalledWith(
      "/settings/appearance",
    );
  });
});
