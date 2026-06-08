import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react-native";
import { useOnboardingStore } from "../../stores/app/useOnboardingStore";

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn(),
  hideAsync: jest.fn(),
}));

jest.mock("expo-router", () => {
  const ReactLocal = require("react");
  const { Text: RNText } = require("react-native");
  return {
    Stack: (_props: any) => ReactLocal.createElement(RNText, { testID: "stack" }, "stack"),
  };
});

jest.mock("../../e2e/bootstrap", () => ({
  bootstrapE2EFullScenario: async () => {},
}));

jest.mock("../../components/common/AnimatedSplashScreen", () => ({
  AnimatedSplashScreen: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("../../components/common/FontProvider", () => ({
  FontProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("../../components/common/UpdateBanner", () => ({
  UpdateBanner: () => null,
}));

jest.mock("../../hooks/common/useFontLoader", () => ({
  useFontLoader: () => ({ fontsLoaded: true, fontError: null }),
}));

jest.mock("../../hooks/astrometry/useAutoSolve", () => ({
  useAutoSolve: () => {},
}));

jest.mock("../../hooks/backup/useAutoBackup", () => ({
  useAutoBackup: () => {},
}));

jest.mock("../../hooks/common/useTooltipGuide", () => ({
  TooltipGuideProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("../../lib/utils/imageExport", () => ({
  cleanExpiredExports: () => {},
}));

jest.mock("../../lib/logger", () => ({
  Logger: {
    configure: () => {},
    error: () => {},
    info: () => {},
    warn: () => {},
    debug: () => {},
  },
  cleanLogExports: () => {},
  initLoggerRuntime: async () => {},
}));

jest.mock("../../lib/cache/pixelCache", () => ({
  configurePixelCache: () => {},
}));

jest.mock("../../lib/cache/imageLoadCache", () => ({
  configureImageLoadCache: () => {},
}));

jest.mock("../../lib/cache/runtimeDiskCache", () => ({
  configureRuntimeDiskCache: () => {},
  prepareRuntimeDiskCache: async () => {},
}));

jest.mock("../../lib/gallery/thumbnailWorkflow", () => ({
  pruneThumbnailCacheWithPolicy: () => {},
}));

jest.mock("../../lib/targets/targetIntegrity", () => ({
  reconcileAllStores: () => ({ valid: true, changed: false, report: null, errors: [] }),
}));

jest.mock("../../stores/app/useSettingsStore", () => {
  const useSettingsStore = (selector: (s: any) => any) =>
    selector({
      orientationLock: "default",
      pixelCacheMaxEntries: 10,
      pixelCacheMaxSizeMB: 1,
      imageLoadCacheMaxEntries: 10,
      imageLoadCacheMaxSizeMB: 1,
      logMinLevel: "info",
      logMaxEntries: 1000,
      logConsoleOutput: false,
      logPersistEnabled: false,
    });

  (useSettingsStore as any).persist = {
    hasHydrated: () => true,
    onFinishHydration: (cb: () => void) => {
      cb();
      return () => {};
    },
  };

  return { useSettingsStore };
});

jest.mock("../../stores/observation/useTargetStore", () => {
  const useTargetStore = () => ({});
  (useTargetStore as any).persist = {
    hasHydrated: () => true,
    onFinishHydration: (cb: () => void) => {
      cb();
      return () => {};
    },
  };
  return { useTargetStore };
});

jest.mock("../../stores/files/useFitsStore", () => {
  const useFitsStore = () => ({});
  (useFitsStore as any).persist = {
    hasHydrated: () => true,
    onFinishHydration: (cb: () => void) => {
      cb();
      return () => {};
    },
  };
  return { useFitsStore };
});

jest.mock("../../stores/observation/useTargetGroupStore", () => {
  const useTargetGroupStore = () => ({});
  (useTargetGroupStore as any).persist = {
    hasHydrated: () => true,
    onFinishHydration: (cb: () => void) => {
      cb();
      return () => {};
    },
  };
  return { useTargetGroupStore };
});

jest.mock("../../stores/observation/useSessionStore", () => {
  const state = { plans: [], updatePlan: jest.fn() };
  const useSessionStore = (selector?: (s: typeof state) => unknown) =>
    typeof selector === "function" ? selector(state) : state;
  (useSessionStore as any).getState = () => state;
  (useSessionStore as any).persist = {
    hasHydrated: () => true,
    onFinishHydration: (cb: () => void) => {
      cb();
      return () => {};
    },
  };
  return { useSessionStore };
});

jest.mock("../../components/common/OnboardingScreen", () => {
  const ReactLocal = require("react");
  const { Text: RNText } = require("react-native");
  return {
    OnboardingScreen: () =>
      ReactLocal.createElement(RNText, { testID: "onboarding-screen" }, "onboarding"),
  };
});

describe("_layout.tsx onboarding restart", () => {
  const originalHasHydrated = useOnboardingStore.persist.hasHydrated;
  const originalOnFinishHydration = useOnboardingStore.persist.onFinishHydration;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_E2E = "0";

    useOnboardingStore.setState({
      hasCompletedOnboarding: true,
      currentStep: 0,
      hasCompletedTooltipGuide: false,
      completedGuidePages: [],
      activeGuidePage: null,
      tooltipStep: 0,
    });

    (useOnboardingStore.persist as any).hasHydrated = () => true;
    (useOnboardingStore.persist as any).onFinishHydration = (cb: () => void) => {
      cb();
      return () => {};
    };
  });

  afterEach(() => {
    (useOnboardingStore.persist as any).hasHydrated = originalHasHydrated;
    (useOnboardingStore.persist as any).onFinishHydration = originalOnFinishHydration;
  });

  it("shows onboarding immediately after resetting onboarding state at runtime", async () => {
    const Screen = require("../_layout").default;

    render(<Screen />);

    await waitFor(() => expect(screen.getByTestId("stack")).toBeTruthy());
    expect(screen.queryByTestId("onboarding-screen")).toBeNull();

    act(() => {
      useOnboardingStore.getState().resetOnboarding();
    });

    await waitFor(() => expect(screen.getByTestId("onboarding-screen")).toBeTruthy());
  }, 15000);

  it("does not show onboarding UI in E2E mode even when onboarding is incomplete", async () => {
    process.env.EXPO_PUBLIC_E2E = "1";
    useOnboardingStore.setState({
      hasCompletedOnboarding: false,
      currentStep: 0,
      hasCompletedTooltipGuide: false,
      completedGuidePages: [],
      activeGuidePage: null,
      tooltipStep: 0,
    });

    const Screen = require("../_layout").default;
    render(<Screen />);

    await waitFor(() => expect(screen.getByTestId("stack")).toBeTruthy());
    expect(screen.queryByTestId("onboarding-screen")).toBeNull();
  });
});
