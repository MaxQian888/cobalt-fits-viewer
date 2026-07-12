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
  const { isActive, skip, next, registerTarget } = useGuideStep("files", 0);

  React.useEffect(() => registerTarget("files-import"), [registerTarget]);

  return (
    <>
      <Text testID="active">{isActive ? "active" : "inactive"}</Text>
      <TouchableOpacity onPress={skip}>
        <Text>skip</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={next}>
        <Text>next</Text>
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

  it("completes the page on next when remaining step targets are not mounted", () => {
    // Only "files-import" is registered; "files-sort" is unmounted (empty file
    // list), so next() from step 0 must finish the page instead of advancing
    // to a step that can never render.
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

    expect(screen.getByTestId("active")).toHaveTextContent("active");

    fireEvent.press(screen.getByText("next"));

    expect(useOnboardingStore.getState().completedGuidePages).toEqual(["files"]);
    expect(useOnboardingStore.getState().activeGuidePage).toBeNull();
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
