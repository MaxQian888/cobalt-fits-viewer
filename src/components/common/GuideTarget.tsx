/**
 * GuideTarget
 *
 * Wraps a target UI element with a heroui-native Popover-based tooltip guide.
 * When the current guide step matches this target, a bubble tooltip is shown
 * with a dimmed overlay and arrow pointing to the element.
 *
 * When the guide is inactive or this step is not active, renders children only
 * with zero overhead. The target name is registered with the guide provider on
 * mount so unmounted targets can be skipped.
 */

import { useEffect, type ReactNode } from "react";
import { View, Text, useWindowDimensions } from "react-native";
import { Button, Popover, useThemeColor } from "heroui-native";
import { useI18n } from "../../i18n/useI18n";
import { useGuideStep } from "../../hooks/common/useTooltipGuide";

interface GuideTargetProps {
  name: string;
  page: string;
  order: number;
  children: ReactNode;
  placement?: "top" | "bottom" | "left" | "right";
}

export function GuideTarget({ name, page, order, children, placement }: GuideTargetProps) {
  const { t } = useI18n();
  const {
    isActive,
    stepConfig,
    currentStep,
    totalSteps,
    isLastStep,
    registerTarget,
    next,
    skip,
    skipAll,
  } = useGuideStep(page, order);
  const [accentColor] = useThemeColor(["success"]);
  const { width: windowWidth } = useWindowDimensions();

  useEffect(() => registerTarget(name), [registerTarget, name]);

  if (!isActive || !stepConfig || stepConfig.targetName !== name) {
    return <>{children}</>;
  }

  const resolvedPlacement = placement ?? stepConfig.placement;
  const contentWidth = Math.min(windowWidth - 32, 320);

  return (
    <Popover isOpen onOpenChange={() => {}}>
      <Popover.Trigger asChild>
        <View
          style={{
            borderWidth: 2,
            borderColor: accentColor,
            borderRadius: 12,
            borderStyle: "dashed",
          }}
        >
          {children}
        </View>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Overlay className="bg-black/50" closeOnPress={false} />
        <Popover.Content
          presentation="popover"
          placement={resolvedPlacement}
          width={contentWidth}
          className="rounded-xl border border-border px-4 py-3"
        >
          <Popover.Arrow />
          <Popover.Title>{t(stepConfig.titleKey)}</Popover.Title>
          <Popover.Description>{t(stepConfig.descKey)}</Popover.Description>
          <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-xs text-muted">
              {currentStep + 1} / {totalSteps}
            </Text>
            <View className="flex-shrink flex-row flex-wrap items-center justify-end gap-1">
              <Button variant="ghost" size="sm" onPress={skip}>
                <Button.Label className="text-muted">
                  {t("onboarding.tooltip.skipPage")}
                </Button.Label>
              </Button>
              <Button variant="ghost" size="sm" onPress={skipAll}>
                <Button.Label className="text-muted">
                  {t("onboarding.tooltip.skipAll")}
                </Button.Label>
              </Button>
              <Button variant="primary" size="sm" onPress={next}>
                <Button.Label>
                  {isLastStep ? t("onboarding.tooltip.done") : t("onboarding.tooltip.next")}
                </Button.Label>
              </Button>
            </View>
          </View>
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  );
}
