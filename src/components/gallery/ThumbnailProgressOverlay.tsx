import { Text, View } from "react-native";
import { useThemeColor } from "heroui-native";
import { useI18n } from "../../i18n/useI18n";
import { ratioToPercentInt } from "../../lib/utils/progress";
import { formatBytes, type ThumbnailLoadSnapshot } from "./thumbnailLoading";
import { AnimatedProgressBar } from "../common/AnimatedProgressBar";

interface ThumbnailProgressOverlayProps {
  snapshot: ThumbnailLoadSnapshot;
}

export function ThumbnailProgressOverlay({ snapshot }: ThumbnailProgressOverlayProps) {
  const { t } = useI18n();
  const successColor = useThemeColor("success");
  if (snapshot.stage === "ready") return null;

  const percent = ratioToPercentInt(snapshot.progress);
  const stageLabel =
    snapshot.stage === "loading"
      ? t("gallery.thumbnailStageLoading")
      : snapshot.stage === "decoding"
        ? t("gallery.thumbnailStageDecoding")
        : snapshot.stage === "error"
          ? t("gallery.thumbnailStageError")
          : t("gallery.thumbnailStageWaiting");
  const detail =
    snapshot.hasByteProgress && snapshot.totalBytes > 0
      ? t("gallery.thumbnailBytesProgress", {
          loaded: formatBytes(snapshot.loadedBytes),
          total: formatBytes(snapshot.totalBytes),
        })
      : stageLabel;

  return (
    <View className="absolute bottom-1 left-1 right-1 rounded-md bg-black/65 px-1.5 py-1">
      <View className="flex-row items-center justify-between">
        <Text className="text-[8px] text-white/90" numberOfLines={1}>
          {detail}
        </Text>
        <Text className="text-[8px] font-semibold text-white">{percent}%</Text>
      </View>
      <AnimatedProgressBar
        progress={percent}
        color={successColor}
        className="mt-1 h-1 overflow-hidden rounded-full bg-white/20"
      />
    </View>
  );
}
