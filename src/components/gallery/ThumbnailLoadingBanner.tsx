import { Text, View } from "react-native";
import { Alert, Spinner, Surface, useThemeColor } from "heroui-native";
import { useI18n } from "../../i18n/useI18n";
import { ratioToPercentInt } from "../../lib/utils/progress";
import { formatBytes, type ThumbnailLoadingSummary } from "./thumbnailLoading";
import { AnimatedProgressBar } from "../common/AnimatedProgressBar";

interface ThumbnailLoadingBannerProps {
  summary: ThumbnailLoadingSummary | null;
}

export function ThumbnailLoadingBanner({ summary }: ThumbnailLoadingBannerProps) {
  const { t } = useI18n();
  const successColor = useThemeColor("success");
  if (!summary || summary.totalCount === 0 || summary.loadingCount <= 0) return null;

  const percent = ratioToPercentInt(summary.progress);
  const detail =
    summary.totalBytes > 0
      ? t("gallery.thumbnailBytesProgress", {
          loaded: formatBytes(summary.loadedBytes),
          total: formatBytes(summary.totalBytes),
        })
      : t("gallery.thumbnailCountProgress", {
          completed: summary.completedCount,
          total: summary.totalCount,
        });

  return (
    <Surface variant="secondary" className="mb-3 p-2">
      <Alert status={summary.errorCount > 0 ? "warning" : "accent"}>
        <Alert.Indicator>
          <Spinner size="sm" color={summary.errorCount > 0 ? "warning" : "default"} />
        </Alert.Indicator>
        <Alert.Content>
          <Alert.Title>{t("gallery.thumbnailLoadingTitle")}</Alert.Title>
          <Alert.Description>{detail}</Alert.Description>
        </Alert.Content>
      </Alert>
      <AnimatedProgressBar
        progress={percent}
        color={successColor}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-tertiary"
      />
      <View className="mt-1 flex-row items-center justify-between">
        <Text className="text-[10px] text-muted">
          {t("gallery.thumbnailCountProgress", {
            completed: summary.completedCount,
            total: summary.totalCount,
          })}
        </Text>
        <Text className="text-[10px] font-semibold text-foreground">{percent}%</Text>
      </View>
    </Surface>
  );
}
