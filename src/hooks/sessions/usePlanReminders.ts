import { useEffect, useRef } from "react";
import { useSessionStore } from "../../stores/observation/useSessionStore";
import { LOG_TAGS, Logger } from "../../lib/logger";
import { reconcilePlanReminders } from "../../lib/notifications/planReminders";

/**
 * Reconcile scheduled local reminders for observation plans after the session store
 * finishes hydrating from persisted storage.
 */
export function usePlanReminders() {
  const hasRunRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const runOnce = () => {
      if (cancelled || hasRunRef.current) return;
      if (!useSessionStore.persist.hasHydrated()) return;

      hasRunRef.current = true;

      const { plans, updatePlan } = useSessionStore.getState();
      void reconcilePlanReminders(plans, {
        updatePlan,
        allowPermissionPrompt: false,
      })
        .then((summary) => {
          const changed = summary.scheduled + summary.cancelled;
          if (changed > 0) {
            Logger.info(LOG_TAGS.Sessions, "Plan reminders reconciled", summary);
          }
        })
        .catch((error) => {
          Logger.warn(LOG_TAGS.Sessions, "Plan reminders reconcile failed", error);
        });
    };

    const unsub = useSessionStore.persist.onFinishHydration(runOnce);
    runOnce();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);
}
