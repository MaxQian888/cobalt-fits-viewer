import React from "react";
import { render, screen } from "@testing-library/react-native";
import Screen from "../processing";
import {
  mockResponsiveLayout,
  mockSafeAreaInsets,
  mockSettingsHeader,
  mockUseI18n,
} from "../testUtils";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("../testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("../testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("../testUtils").mockSafeAreaInsets(),
}));

jest.mock("../../../components/settings", () => ({
  SettingsHeader: require("../testUtils").mockSettingsHeader,
}));

jest.mock("../../../components/settings/processing", () => ({
  ProcessingEditorSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-editor-section">editor</Text>;
  },
  ProcessingStackingSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-stacking-section">stacking</Text>;
  },
  ProcessingExportSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-export-section">export</Text>;
  },
  ProcessingComposeSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-compose-section">compose</Text>;
  },
  ProcessingVideoSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-video-section">video</Text>;
  },
  ProcessingPerformanceSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-performance-section">performance</Text>;
  },
  ProcessingFrameClassSection: () => {
    const { Text } = require("react-native");
    return <Text testID="processing-frame-class-section">frame classification</Text>;
  },
}));

describe("settings/processing.tsx route", () => {
  it("renders the processing screen and all subsection components", () => {
    render(<Screen />);

    expect(screen.getByTestId("e2e-screen-settings__processing")).toBeTruthy();
    expect(screen.getByTestId("processing-editor-section")).toBeTruthy();
    expect(screen.getByTestId("processing-stacking-section")).toBeTruthy();
    expect(screen.getByTestId("processing-export-section")).toBeTruthy();
    expect(screen.getByTestId("processing-compose-section")).toBeTruthy();
    expect(screen.getByTestId("processing-video-section")).toBeTruthy();
    expect(screen.getByTestId("processing-performance-section")).toBeTruthy();
    expect(screen.getByTestId("processing-frame-class-section")).toBeTruthy();
  });
});
