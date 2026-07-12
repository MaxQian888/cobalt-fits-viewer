/**
 * Tooltip Guide Hook + Context
 *
 * Provides a context-based API for managing the per-page bubble tooltip guide.
 * Uses heroui-native Popover for rendering; this module handles state + routing logic.
 *
 * GuideTarget components register their target names on mount. Steps whose
 * target is not currently mounted (e.g. the sort bar when the file list is
 * empty) are skipped automatically so the guide can never get stuck.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { usePathname } from "expo-router";
import { useOnboardingStore } from "../../stores/app/useOnboardingStore";
import { isE2EMode } from "../../e2e/env";
import {
  getPageSteps,
  getStepConfig,
  GUIDE_PAGES,
  type GuideStepConfig,
} from "../../lib/onboarding/guideSteps";

interface TooltipGuideContextValue {
  isGuideActive: boolean;
  activePage: string | null;
  currentStep: number;
  registeredTargets: ReadonlySet<string>;
  registerTarget: (name: string) => () => void;
  next: () => void;
  skip: () => void;
  skipAll: () => void;
}

const DEFAULT_CONTEXT: TooltipGuideContextValue = {
  isGuideActive: false,
  activePage: null,
  currentStep: 0,
  registeredTargets: new Set(),
  registerTarget: () => () => {},
  next: () => {},
  skip: () => {},
  skipAll: () => {},
};

const TooltipGuideContext = createContext<TooltipGuideContextValue>(DEFAULT_CONTEXT);

function pathnameToGuidePage(pathname: string): string | null {
  if (pathname === "/" || pathname === "/(tabs)" || pathname === "/(tabs)/index") return "files";
  if (pathname === "/(tabs)/gallery" || pathname === "/gallery") return "gallery";
  if (pathname === "/(tabs)/targets" || pathname === "/targets") return "targets";
  if (pathname === "/(tabs)/sessions" || pathname === "/sessions") return "sessions";
  return null;
}

export function TooltipGuideProvider({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const e2eMode = isE2EMode();

  const hasCompletedOnboarding = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const hasCompletedTooltipGuide = useOnboardingStore((s) => s.hasCompletedTooltipGuide);
  const completedGuidePages = useOnboardingStore((s) => s.completedGuidePages);
  const activeGuidePage = useOnboardingStore((s) => s.activeGuidePage);
  const tooltipStep = useOnboardingStore((s) => s.tooltipStep);
  const setActiveGuidePage = useOnboardingStore((s) => s.setActiveGuidePage);
  const setTooltipStep = useOnboardingStore((s) => s.setTooltipStep);
  const completeGuidePage = useOnboardingStore((s) => s.completeGuidePage);
  const completeTooltipGuide = useOnboardingStore((s) => s.completeTooltipGuide);

  const guideEnabled = !e2eMode && hasCompletedOnboarding && !hasCompletedTooltipGuide;
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [registeredTargets, setRegisteredTargets] = useState<ReadonlySet<string>>(new Set());

  const registerTarget = useCallback((name: string) => {
    setRegisteredTargets((prev) => {
      if (prev.has(name)) return prev;
      const nextSet = new Set(prev);
      nextSet.add(name);
      return nextSet;
    });
    return () => {
      setRegisteredTargets((prev) => {
        if (!prev.has(name)) return prev;
        const nextSet = new Set(prev);
        nextSet.delete(name);
        return nextSet;
      });
    };
  }, []);

  const getAvailableSteps = useCallback(
    (page: string): GuideStepConfig[] =>
      getPageSteps(page).filter((step) => registeredTargets.has(step.targetName)),
    [registeredTargets],
  );

  const finishPage = useCallback(
    (page: string) => {
      completeGuidePage(page);
      setActiveGuidePage(null);

      // If this was the last remaining incomplete page, complete the whole guide.
      const remaining = GUIDE_PAGES.filter((p) => p !== page && !completedGuidePages.includes(p));
      if (remaining.length === 0) {
        completeTooltipGuide();
      }
    },
    [completeGuidePage, setActiveGuidePage, completedGuidePages, completeTooltipGuide],
  );

  // Auto-activate guide for current tab page
  useEffect(() => {
    if (!guideEnabled) return;

    const page = pathnameToGuidePage(pathname);
    if (!page) {
      // Not on a tab page — deactivate
      if (activeGuidePage) setActiveGuidePage(null);
      return;
    }

    if (completedGuidePages.includes(page)) {
      // Page already completed
      if (activeGuidePage === page) setActiveGuidePage(null);
      return;
    }

    if (activeGuidePage === page) return; // Already active

    // Delay activation so the page renders first
    if (delayRef.current) clearTimeout(delayRef.current);
    delayRef.current = setTimeout(() => {
      setActiveGuidePage(page);
    }, 600);

    return () => {
      if (delayRef.current) clearTimeout(delayRef.current);
    };
  }, [pathname, guideEnabled, completedGuidePages, activeGuidePage, setActiveGuidePage]);

  // Skip steps whose target is not mounted; complete the page when no
  // remaining step has a mounted target (otherwise the guide gets stuck
  // and re-appears from step 0 on every visit).
  useEffect(() => {
    if (!guideEnabled || !activeGuidePage) return;

    const cfg = getStepConfig(activeGuidePage, tooltipStep);
    if (cfg && registeredTargets.has(cfg.targetName)) return;

    // Small delay so freshly-mounted targets can register first.
    const timer = setTimeout(() => {
      const fallback = getAvailableSteps(activeGuidePage).find((s) => s.order >= tooltipStep);
      if (fallback) {
        setTooltipStep(fallback.order);
      } else {
        finishPage(activeGuidePage);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [
    guideEnabled,
    activeGuidePage,
    tooltipStep,
    registeredTargets,
    getAvailableSteps,
    setTooltipStep,
    finishPage,
  ]);

  const isGuideActive = guideEnabled && activeGuidePage !== null;

  const next = useCallback(() => {
    if (!activeGuidePage) return;
    const nextAvailable = getAvailableSteps(activeGuidePage).find((s) => s.order > tooltipStep);
    if (nextAvailable) {
      setTooltipStep(nextAvailable.order);
    } else {
      finishPage(activeGuidePage);
    }
  }, [activeGuidePage, tooltipStep, getAvailableSteps, setTooltipStep, finishPage]);

  const skip = useCallback(() => {
    if (!activeGuidePage) return;
    finishPage(activeGuidePage);
  }, [activeGuidePage, finishPage]);

  const skipAll = useCallback(() => {
    completeTooltipGuide();
  }, [completeTooltipGuide]);

  const value: TooltipGuideContextValue = {
    isGuideActive,
    activePage: activeGuidePage,
    currentStep: tooltipStep,
    registeredTargets,
    registerTarget,
    next,
    skip,
    skipAll,
  };

  return <TooltipGuideContext.Provider value={value}>{children}</TooltipGuideContext.Provider>;
}

export function useGuideStep(
  page: string,
  order: number,
): {
  isActive: boolean;
  stepConfig: GuideStepConfig | undefined;
  currentStep: number;
  totalSteps: number;
  isLastStep: boolean;
  registerTarget: (name: string) => () => void;
  next: () => void;
  skip: () => void;
  skipAll: () => void;
} {
  const ctx = useContext(TooltipGuideContext);
  const isActive = ctx.isGuideActive && ctx.activePage === page && ctx.currentStep === order;
  const stepConfig = getStepConfig(page, order);

  // Count only steps whose target is actually mounted so "1 / 2" stays honest
  // when some targets are conditionally hidden.
  const availableSteps = getPageSteps(page).filter((s) => ctx.registeredTargets.has(s.targetName));
  const stepIndex = availableSteps.findIndex((s) => s.order === order);
  const totalSteps = availableSteps.length;
  const isLastStep = stepIndex >= 0 && stepIndex === totalSteps - 1;

  return {
    isActive,
    stepConfig,
    currentStep: stepIndex >= 0 ? stepIndex : 0,
    totalSteps,
    isLastStep,
    registerTarget: ctx.registerTarget,
    next: ctx.next,
    skip: ctx.skip,
    skipAll: ctx.skipAll,
  };
}
