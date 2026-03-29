import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import TargetStatsScreen from "../stats";

const mockBack = jest.fn();

const mockResponsiveLayout = {
  contentPaddingTop: 0,
  horizontalPadding: 16,
};

const mockStatisticsState = {
  statistics: { totalTargets: 2, totalFrames: 3 },
  monthlyStats: [{ month: "2025-11", targetsCount: 2, framesCount: 3, exposureSeconds: 9000 }],
};

jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
  }),
}));

jest.mock("heroui-native", () => {
  const React = require("react");
  const { Pressable, Text } = require("react-native");
  const Button = ({
    children,
    onPress,
    testID,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    testID?: string;
  }) => React.createElement(Pressable, { testID, onPress }, children);
  Button.Label = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);

  return {
    Button,
    useThemeColor: () => "#6b7280",
  };
});

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => mockResponsiveLayout,
}));

jest.mock("../../../hooks/targets/useTargetStatistics", () => ({
  useTargetStatistics: () => mockStatisticsState,
}));

jest.mock("../../../components/targets/StatisticsDashboard", () => ({
  StatisticsDashboard: ({
    statistics,
    monthlyStats,
  }: {
    statistics: { totalTargets: number; totalFrames: number };
    monthlyStats: Array<{ month: string }>;
  }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(
      Text,
      { testID: "target-stats-dashboard" },
      `${statistics.totalTargets}:${statistics.totalFrames}:${monthlyStats.length}`,
    );
  },
}));

describe("target/stats.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the statistics dashboard and routes back", () => {
    render(<TargetStatsScreen />);

    expect(screen.getByTestId("e2e-screen-target__stats")).toBeTruthy();
    expect(screen.getByTestId("target-stats-dashboard")).toHaveTextContent("2:3:1");

    fireEvent.press(screen.getByTestId("e2e-action-target__stats-back"));
    expect(mockBack).toHaveBeenCalled();
  });
});
