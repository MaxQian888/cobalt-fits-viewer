import React from "react";
import { Text, TouchableOpacity } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { TooltipGuideProvider, useGuideStep } from "../useTooltipGuide";
import { useOnboardingStore } from "../../../stores/app/useOnboardingStore";

// Mock storage used by zustand persist
jest.mock("../../../lib/storage", () => ({
  zustandAsyncStorage: {
    getItem: jest.fn().mockReturnValue(null),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

let mockPathname = "/(tabs)/index";

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
}));

function resetOnboardingState() {
  useOnboardingStore.setState({
    hasCompletedOnboarding: false,
    currentStep: 0,
    hasCompletedTooltipGuide: false,
    completedGuidePages: [],
    activeGuidePage: null,
    tooltipStep: 0,
  });
}

function TestHarness() {
  const { isActive, skip } = useGuideStep("files", 0);

  return (
    <>
      <Text testID="active">{isActive ? "active" : "inactive"}</Text>
      <TouchableOpacity onPress={skip}>
        <Text>skip</Text>
      </TouchableOpacity>
    </>
  );
}

describe("TooltipGuideProvider", () => {
  const originalE2E = process.env.EXPO_PUBLIC_E2E;

  beforeEach(() => {
    resetOnboardingState();
    mockPathname = "/(tabs)/index";
    process.env.EXPO_PUBLIC_E2E = originalE2E;
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_E2E = originalE2E;
  });

  it("completes the tooltip guide when skipping the last remaining page", () => {
    useOnboardingStore.setState({
      hasCompletedOnboarding: true,
      hasCompletedTooltipGuide: false,
      completedGuidePages: ["gallery", "targets", "sessions"],
      activeGuidePage: "files",
      tooltipStep: 0,
    });

    render(
      <TooltipGuideProvider>
        <TestHarness />
      </TooltipGuideProvider>,
    );

    fireEvent.press(screen.getByText("skip"));

    expect(useOnboardingStore.getState().completedGuidePages).toEqual([
      "gallery",
      "targets",
      "sessions",
      "files",
    ]);
    expect(useOnboardingStore.getState().hasCompletedTooltipGuide).toBe(true);
  });

  it("does not activate the tooltip guide in E2E mode", () => {
    process.env.EXPO_PUBLIC_E2E = "1";
    useOnboardingStore.setState({
      hasCompletedOnboarding: true,
      hasCompletedTooltipGuide: false,
      completedGuidePages: [],
      activeGuidePage: "files",
      tooltipStep: 0,
    });

    render(
      <TooltipGuideProvider>
        <TestHarness />
      </TooltipGuideProvider>,
    );

    expect(screen.getByTestId("active")).toHaveTextContent("inactive");
  });
});
