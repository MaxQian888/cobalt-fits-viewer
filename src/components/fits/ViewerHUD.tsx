import { memo } from "react";
import { View, Text } from "react-native";
import { Button, Card } from "heroui-native";
import { Ionicons } from "@expo/vector-icons";

interface ViewerHUDProps {
  visible: boolean;
  top: number;
  left: number;

  zoomPercent: number;
  stretchLabel: string;
  colormapLabel: string;
  hduLabel?: string | null;
  frameLabel?: string | null;
  wcsStatusLabel: string;

  showGrid: boolean;
  showCrosshair: boolean;
  showPixelInfo: boolean;
  showMinimap: boolean;

  onToggleGrid: () => void;
  onToggleCrosshair: () => void;
  onTogglePixelInfo: () => void;
  onToggleMinimap: () => void;
  onToggleHud: () => void;
}

export const ViewerHUD = memo(function ViewerHUD({
  visible,
  top,
  left,
  zoomPercent,
  stretchLabel,
  colormapLabel,
  hduLabel,
  frameLabel,
  wcsStatusLabel,
  showGrid,
  showCrosshair,
  showPixelInfo,
  showMinimap,
  onToggleGrid,
  onToggleCrosshair,
  onTogglePixelInfo,
  onToggleMinimap,
  onToggleHud,
}: ViewerHUDProps) {
  if (!visible) return null;

  const gridIcon = showGrid ? "grid" : "grid-outline";
  const crosshairIcon = showCrosshair ? "add" : "add-outline";
  const pixelIcon = showPixelInfo ? "information-circle" : "information-circle-outline";
  const minimapIcon = showMinimap ? "map" : "map-outline";

  return (
    <View className="absolute" style={{ top, left }}>
      <Card variant="secondary" className="bg-black/70">
        <Card.Body className="px-3 py-2 gap-1.5">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[10px] font-mono text-neutral-100" allowFontScaling={false}>
              {zoomPercent}%
            </Text>
            <Button
              testID="e2e-action-viewer-hud-hide"
              size="sm"
              variant="ghost"
              isIconOnly
              onPress={onToggleHud}
              className="h-6 w-6 bg-black/30 rounded-full"
            >
              <Ionicons name="eye-off-outline" size={14} color="#fff" />
            </Button>
          </View>

          <Text
            className="text-[10px] text-neutral-200"
            numberOfLines={1}
            ellipsizeMode="tail"
            allowFontScaling={false}
          >
            {stretchLabel} · {colormapLabel}
          </Text>

          <View className="flex-row flex-wrap items-center gap-2">
            {hduLabel && (
              <Text className="text-[9px] text-neutral-300" allowFontScaling={false}>
                {hduLabel}
              </Text>
            )}
            {frameLabel && (
              <Text className="text-[9px] text-neutral-300" allowFontScaling={false}>
                {frameLabel}
              </Text>
            )}
            <Text className="text-[9px] text-neutral-400" allowFontScaling={false}>
              {wcsStatusLabel}
            </Text>
          </View>

          <View className="flex-row items-center gap-1">
            <Button
              testID="e2e-action-viewer-hud-toggle-grid"
              size="sm"
              variant="ghost"
              isIconOnly
              onPress={onToggleGrid}
              className={`h-7 w-7 rounded-lg ${showGrid ? "bg-success/25" : "bg-black/35"}`}
            >
              <Ionicons name={gridIcon} size={14} color="#fff" />
            </Button>
            <Button
              testID="e2e-action-viewer-hud-toggle-crosshair"
              size="sm"
              variant="ghost"
              isIconOnly
              onPress={onToggleCrosshair}
              className={`h-7 w-7 rounded-lg ${showCrosshair ? "bg-success/25" : "bg-black/35"}`}
            >
              <Ionicons name={crosshairIcon} size={14} color="#fff" />
            </Button>
            <Button
              testID="e2e-action-viewer-hud-toggle-pixel"
              size="sm"
              variant="ghost"
              isIconOnly
              onPress={onTogglePixelInfo}
              className={`h-7 w-7 rounded-lg ${showPixelInfo ? "bg-success/25" : "bg-black/35"}`}
            >
              <Ionicons name={pixelIcon} size={14} color="#fff" />
            </Button>
            <Button
              testID="e2e-action-viewer-hud-toggle-minimap"
              size="sm"
              variant="ghost"
              isIconOnly
              onPress={onToggleMinimap}
              className={`h-7 w-7 rounded-lg ${showMinimap ? "bg-success/25" : "bg-black/35"}`}
            >
              <Ionicons name={minimapIcon} size={14} color="#fff" />
            </Button>
          </View>
        </Card.Body>
      </Card>
    </View>
  );
});
