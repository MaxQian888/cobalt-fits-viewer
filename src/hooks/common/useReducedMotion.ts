import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export function useReducedMotion() {
  const [reducedMotionEnabled, setReducedMotionEnabled] = useState(false);

  useEffect(() => {
    let mounted = true;
    const update = (enabled: boolean) => {
      if (!mounted) return;
      setReducedMotionEnabled(Boolean(enabled));
    };

    const maybePromise = AccessibilityInfo.isReduceMotionEnabled?.();
    if (maybePromise && typeof (maybePromise as Promise<boolean>).then === "function") {
      (maybePromise as Promise<boolean>).then(update).catch(() => undefined);
    }

    const subscription = AccessibilityInfo.addEventListener?.("reduceMotionChanged", update);
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  return reducedMotionEnabled;
}
