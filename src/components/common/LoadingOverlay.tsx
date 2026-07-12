import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Button, Spinner, useThemeColor } from "heroui-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useI18n } from "../../i18n/useI18n";
import { clampPercentInt } from "../../lib/utils/progress";
import { useReducedMotion } from "../../hooks/common/useReducedMotion";
import { AnimatedProgressBar } from "./AnimatedProgressBar";

interface LoadingOverlayProps {
  message?: string;
  visible?: boolean;
  percent?: number;
  currentFile?: string;
  current?: number;
  total?: number;
  success?: number;
  failed?: number;
  skippedDuplicate?: number;
  skippedUnsupported?: number;
  onCancel?: () => void;
}

const ENTER_DURATION_MS = 180;
const EXIT_DURATION_MS = 160;

export function LoadingOverlay({
  message,
  visible = true,
  percent,
  currentFile,
  current,
  total,
  success,
  failed,
  skippedDuplicate,
  skippedUnsupported,
  onCancel,
}: LoadingOverlayProps) {
  const { t } = useI18n();
  const reducedMotion = useReducedMotion();
  const dangerColor = useThemeColor("danger");
  const successColor = useThemeColor("success");

  const clampedPercent = percent == null ? undefined : clampPercentInt(percent);

  const [isMounted, setIsMounted] = useState(visible);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const overlayOpacity = useSharedValue(visible ? 1 : 0);
  const cardScale = useSharedValue(visible ? 1 : 0.96);

  // runOnJS 只能调用 JS 线程定义的函数；在 worklet 回调里内联定义会触发
  // 原生断言崩溃（isHostFunction failed），必须提升到这里。
  const unmountAfterExit = useCallback(() => {
    if (!visibleRef.current) setIsMounted(false);
  }, []);

  useEffect(() => {
    const enterDuration = reducedMotion ? 0 : ENTER_DURATION_MS;
    const exitDuration = reducedMotion ? 0 : EXIT_DURATION_MS;

    if (visible) {
      setIsMounted(true);
      overlayOpacity.value = withTiming(1, {
        duration: enterDuration,
        easing: Easing.out(Easing.cubic),
      });
      cardScale.value = reducedMotion
        ? 1
        : withTiming(1, { duration: enterDuration, easing: Easing.out(Easing.cubic) });
      return;
    }

    overlayOpacity.value = withTiming(
      0,
      { duration: exitDuration, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (!finished) return;
        runOnJS(unmountAfterExit)();
      },
    );
    cardScale.value = reducedMotion
      ? 1
      : withTiming(0.98, { duration: exitDuration, easing: Easing.in(Easing.cubic) });
  }, [visible, reducedMotion, overlayOpacity, cardScale, unmountAfterExit]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  if (!visible && !isMounted) return null;

  return (
    <Animated.View
      className="absolute inset-0 z-50 items-center justify-center bg-black/60"
      style={overlayStyle}
      pointerEvents={visible ? "auto" : "none"}
    >
      <Animated.View
        className="w-72 items-center rounded-2xl bg-surface-secondary p-6"
        style={cardStyle}
      >
        <Spinner size="lg" color="success" />
        <Text className="mt-3 text-sm font-semibold text-foreground">
          {message ?? t("common.loading")}
        </Text>

        {clampedPercent != null && (
          <View className="mt-3 w-full">
            <AnimatedProgressBar
              progress={clampedPercent}
              color={successColor}
              className="h-2 w-full overflow-hidden rounded-full bg-muted/20"
            />
            <Text className="mt-1 text-center text-xs text-muted">{clampedPercent}%</Text>
          </View>
        )}

        {currentFile && (
          <Text className="mt-2 text-xs text-muted" numberOfLines={1}>
            {t("files.currentFile", { name: currentFile })}
          </Text>
        )}

        {current != null && total != null && total > 0 && (
          <Text className="mt-1 text-xs text-muted">
            {t("files.progressDetail", { current: String(current), total: String(total) })}
          </Text>
        )}

        {[success, failed, skippedDuplicate, skippedUnsupported].some((value) => value != null) && (
          <View className="mt-3 w-full rounded-lg bg-muted/10 px-3 py-2">
            {success != null && (
              <Text className="text-xs text-muted">
                {t("files.progressSuccess", { count: success })}
              </Text>
            )}
            {failed != null && (
              <Text className="text-xs text-muted">
                {t("files.progressFailed", { count: failed })}
              </Text>
            )}
            {skippedDuplicate != null && (
              <Text className="text-xs text-muted">
                {t("files.progressSkippedDuplicate", { count: skippedDuplicate })}
              </Text>
            )}
            {skippedUnsupported != null && (
              <Text className="text-xs text-muted">
                {t("files.progressSkippedUnsupported", {
                  count: skippedUnsupported,
                })}
              </Text>
            )}
          </View>
        )}

        {onCancel && (
          <Button size="sm" variant="outline" className="mt-4" onPress={onCancel}>
            <Ionicons name="close-circle-outline" size={16} color={dangerColor} />
            <Button.Label className="text-danger">{t("files.cancelImport")}</Button.Label>
          </Button>
        )}
      </Animated.View>
    </Animated.View>
  );
}
