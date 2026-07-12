import React from "react";
import { Alert } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Screen from "../licenses";

const packageJson = require("../../../../package.json") as {
  dependencies?: Record<string, string>;
};
const sortedPackages = Object.keys(packageJson.dependencies ?? {}).sort((a, b) =>
  a.localeCompare(b),
);

const mockBack = jest.fn();
const mockOpenURL = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
  }),
}));

jest.mock("expo-linking", () => ({
  openURL: (...args: unknown[]) => mockOpenURL(...args),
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

jest.mock("heroui-native", () => {
  const { mockButton: button, mockCard: card, mockSeparator: separator } = require("./testUtils");
  return {
    Button: button,
    Card: card,
    Separator: separator,
    useThemeColor: () => "#888888",
  };
});

describe("settings/licenses.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders the licenses screen and handles back navigation", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__licenses-back"));

    expect(screen.getByTestId("e2e-screen-settings__licenses")).toBeTruthy();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it("opens the app license URL", async () => {
    mockOpenURL.mockResolvedValue(undefined);

    render(<Screen />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__licenses-open-app-license"));

    await waitFor(() => {
      expect(mockOpenURL).toHaveBeenCalledWith(
        "https://github.com/ElementAstro/cobalt-fits-viewer/blob/main/LICENSE",
      );
    });
  });

  it("shows an error alert when opening a license URL fails", async () => {
    mockOpenURL.mockRejectedValueOnce(new Error("boom"));

    render(<Screen />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__licenses-open-app-license"));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith("common.error", "share.failed");
    });
  });

  it("opens third-party package URLs from the dependency list", async () => {
    const firstPackage = sortedPackages[0];
    expect(firstPackage).toBeTruthy();
    mockOpenURL.mockResolvedValue(undefined);

    render(<Screen />);
    fireEvent.press(screen.getByText(firstPackage));

    await waitFor(() => {
      expect(mockOpenURL).toHaveBeenCalledWith(`https://www.npmjs.com/package/${firstPackage}`);
    });
  });

  it("falls back to an empty package list when dependencies metadata is missing", () => {
    const originalDependencies = packageJson.dependencies;
    (packageJson as { dependencies?: Record<string, string> }).dependencies = undefined;

    render(<Screen />);

    expect(screen.getByText('settings.packageCount:{"count":0}')).toBeTruthy();
    (packageJson as { dependencies?: Record<string, string> }).dependencies = originalDependencies;
  });
});
