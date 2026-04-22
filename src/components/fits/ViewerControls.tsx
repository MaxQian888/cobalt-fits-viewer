import { useState, useEffect, useRef, useCallback, memo } from "react";
import { View, Text, ScrollView } from "react-native";
import { Button, Chip } from "heroui-native";
import { Ionicons } from "@expo/vector-icons";
import { useI18n } from "../../i18n/useI18n";
import { useHapticFeedback } from "../../hooks/common/useHapticFeedback";
import { SimpleSlider } from "../common/SimpleSlider";
import type {
  StretchParams,
  StretchType,
  ColormapType,
  ViewerCurvePreset,
} from "../../lib/fits/types";
import { DEFAULT_STRETCH_PARAMS } from "../../lib/fits/types";
import { VIEWER_CURVE_PRESETS } from "../../lib/viewer/presets";
import { getColormapLabel, getStretchLabel } from "../../lib/viewer/labels";
import type { ViewerRenderMode } from "../../lib/viewer/renderMode";

const STRETCHES: StretchType[] = [
  "linear",
  "sqrt",
  "log",
  "asinh",
  "power",
  "zscale",
  "minmax",
  "percentile",
];
const COLORMAPS: ColormapType[] = [
  "grayscale",
  "inverted",
  "heat",
  "cool",
  "thermal",
  "rainbow",
  "jet",
  "viridis",
  "plasma",
  "magma",
  "inferno",
  "cividis",
  "cubehelix",
  "red",
  "green",
  "blue",
];

interface ViewerControlsProps {
  renderMode?: ViewerRenderMode;
  showRenderModeToggle?: boolean;
  onRenderModeChange?: (mode: ViewerRenderMode) => void;
  stretch: StretchType;
  stretchParams: StretchParams;
  colormap: ColormapType;
  brightness: number;
  contrast: number;
  mtfMidtone: number;
  curvePreset: ViewerCurvePreset;
  showGrid: boolean;
  showCrosshair: boolean;
  showPixelInfo: boolean;
  showMinimap: boolean;
  currentHDU: number;
  hduList: Array<{ index: number; type: string | null; hasData: boolean }>;
  currentFrame: number;
  totalFrames: number;
  isDataCube: boolean;
  onStretchChange: (stretch: StretchType) => void;
  onStretchParamsChange: (params: Partial<StretchParams>) => void;
  onColormapChange: (colormap: ColormapType) => void;
  onBrightnessChange: (value: number) => void;
  onContrastChange: (value: number) => void;
  onMtfMidtoneChange: (value: number) => void;
  onCurvePresetChange: (value: ViewerCurvePreset) => void;
  onToggleGrid: () => void;
  onToggleCrosshair: () => void;
  onTogglePixelInfo: () => void;
  onToggleMinimap: () => void;
  onHDUChange: (hdu: number) => void;
  onFrameChange: (frame: number) => void;
  onAutoStretch?: () => void;
  onResetView?: () => void;
  onSavePreset?: () => void;
  onResetToSaved?: () => void;
  onApplyQuickPreset?: (preset: "auto" | "linearReset" | "deepSky" | "moonPlanet") => void;
}

function isImageHDUType(type: string | null) {
  return type === "Image" || type === "CompressedImage";
}

export const ViewerControls = memo(function ViewerControls({
  renderMode,
  showRenderModeToggle,
  onRenderModeChange,
  stretch,
  stretchParams,
  colormap,
  brightness,
  contrast,
  mtfMidtone,
  curvePreset,
  showGrid,
  showCrosshair,
  showPixelInfo,
  showMinimap,
  currentHDU,
  hduList,
  currentFrame,
  totalFrames,
  isDataCube,
  onStretchChange,
  onStretchParamsChange,
  onColormapChange,
  onBrightnessChange,
  onContrastChange,
  onMtfMidtoneChange,
  onCurvePresetChange,
  onToggleGrid,
  onToggleCrosshair,
  onTogglePixelInfo,
  onToggleMinimap,
  onHDUChange,
  onFrameChange,
  onAutoStretch,
  onResetView,
  onSavePreset,
  onResetToSaved,
  onApplyQuickPreset,
}: ViewerControlsProps) {
  const { t } = useI18n();
  const haptics = useHapticFeedback();
  const isTrueColor = renderMode === "true-color";

  const effectiveParams = {
    ...DEFAULT_STRETCH_PARAMS,
    ...(stretchParams ?? {}),
  };

  return (
    <View className="border-t border-separator bg-background">
      <View className="px-3 py-2">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-[9px] font-semibold uppercase text-muted">{t("viewer.view")}</Text>
          <View className="flex-row gap-1">
            {onAutoStretch && (
              <Button size="sm" variant="ghost" onPress={onAutoStretch} className="px-1.5 py-0.5">
                <Ionicons name="flash-outline" size={10} className="text-success" />
              </Button>
            )}
            {onResetView && (
              <Button
                size="sm"
                variant="ghost"
                isIconOnly
                onPress={onResetView}
                className="h-6 w-6"
              >
                <Ionicons name="scan-outline" size={11} className="text-muted" />
              </Button>
            )}
            {onResetToSaved && (
              <Button
                size="sm"
                variant="ghost"
                isIconOnly
                onPress={onResetToSaved}
                className="h-6 w-6"
              >
                <Ionicons name="refresh-outline" size={11} className="text-muted" />
              </Button>
            )}
            {onSavePreset && (
              <Button
                size="sm"
                variant="ghost"
                isIconOnly
                onPress={onSavePreset}
                className="h-6 w-6"
              >
                <Ionicons name="save-outline" size={11} className="text-muted" />
              </Button>
            )}
          </View>
        </View>

        {onApplyQuickPreset && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
            <View className="flex-row gap-1">
              {[
                { key: "auto" as const, label: t("viewer.presetAuto") },
                { key: "linearReset" as const, label: t("viewer.presetLinearReset") },
                { key: "deepSky" as const, label: t("viewer.presetDeepSky") },
                { key: "moonPlanet" as const, label: t("viewer.presetMoonPlanet") },
              ].map((preset) => (
                <Chip
                  key={preset.key}
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    haptics.selection();
                    onApplyQuickPreset(preset.key);
                  }}
                >
                  <Chip.Label className="text-[9px]">{preset.label}</Chip.Label>
                </Chip>
              ))}
            </View>
          </ScrollView>
        )}

        {showRenderModeToggle && renderMode && onRenderModeChange && (
          <>
            <Text className="text-[9px] font-semibold uppercase text-muted mb-1">
              {t("viewer.renderMode")}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row gap-1">
                <Chip
                  size="sm"
                  variant={renderMode === "true-color" ? "primary" : "secondary"}
                  onPress={() => {
                    haptics.selection();
                    onRenderModeChange("true-color");
                  }}
                >
                  <Chip.Label className="text-[9px]">{t("viewer.renderModeTrueColor")}</Chip.Label>
                </Chip>
                <Chip
                  size="sm"
                  variant={renderMode === "scientific-luminance" ? "primary" : "secondary"}
                  onPress={() => {
                    haptics.selection();
                    onRenderModeChange("scientific-luminance");
                  }}
                >
                  <Chip.Label className="text-[9px]">{t("viewer.renderModeScientific")}</Chip.Label>
                </Chip>
              </View>
            </ScrollView>
          </>
        )}

        {!isTrueColor && (
          <>
            <Text className="text-[9px] font-semibold uppercase text-muted mb-1">
              {t("viewer.stretch")}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row gap-1">
                {STRETCHES.map((s) => (
                  <Chip
                    key={s}
                    size="sm"
                    variant={stretch === s ? "primary" : "secondary"}
                    onPress={() => {
                      haptics.selection();
                      onStretchChange(s);
                    }}
                  >
                    <Chip.Label className="text-[9px]">{getStretchLabel(t, s)}</Chip.Label>
                  </Chip>
                ))}
              </View>
            </ScrollView>

            {(stretch === "asinh" ||
              stretch === "power" ||
              stretch === "percentile" ||
              stretch === "zscale") && (
              <View className="mb-2">
                {stretch === "asinh" && (
                  <SimpleSlider
                    label={t("viewer.asinhSoftening")}
                    value={effectiveParams.asinhSoftening}
                    min={1}
                    max={100}
                    step={1}
                    onValueChange={(value) => onStretchParamsChange({ asinhSoftening: value })}
                  />
                )}

                {stretch === "power" && (
                  <SimpleSlider
                    label={t("viewer.powerExponent")}
                    value={effectiveParams.powerExponent}
                    min={0.1}
                    max={3}
                    step={0.05}
                    onValueChange={(value) => onStretchParamsChange({ powerExponent: value })}
                  />
                )}

                {stretch === "zscale" && (
                  <SimpleSlider
                    label={t("viewer.zscaleContrast")}
                    value={effectiveParams.zscaleContrast}
                    min={0.05}
                    max={1}
                    step={0.01}
                    onValueChange={(value) => onStretchParamsChange({ zscaleContrast: value })}
                  />
                )}

                {stretch === "percentile" && (
                  <>
                    <SimpleSlider
                      label={t("viewer.percentileLow")}
                      value={effectiveParams.percentileLow}
                      min={0}
                      max={99}
                      step={0.5}
                      onValueChange={(value) => {
                        const nextLow = Math.max(0, Math.min(99, value));
                        const nextHigh = Math.max(nextLow + 0.5, effectiveParams.percentileHigh);
                        onStretchParamsChange({
                          percentileLow: nextLow,
                          percentileHigh: Math.min(100, nextHigh),
                        });
                      }}
                    />
                    <SimpleSlider
                      label={t("viewer.percentileHigh")}
                      value={effectiveParams.percentileHigh}
                      min={1}
                      max={100}
                      step={0.5}
                      onValueChange={(value) => {
                        const nextHigh = Math.max(1, Math.min(100, value));
                        const nextLow = Math.min(effectiveParams.percentileLow, nextHigh - 0.5);
                        onStretchParamsChange({
                          percentileLow: Math.max(0, nextLow),
                          percentileHigh: nextHigh,
                        });
                      }}
                    />
                  </>
                )}
              </View>
            )}

            <Text className="text-[9px] font-semibold uppercase text-muted mb-1">
              {t("viewer.colormap")}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row gap-1">
                {COLORMAPS.map((c) => (
                  <Chip
                    key={c}
                    size="sm"
                    variant={colormap === c ? "primary" : "secondary"}
                    onPress={() => {
                      haptics.selection();
                      onColormapChange(c);
                    }}
                  >
                    <Chip.Label className="text-[9px]">{getColormapLabel(t, c)}</Chip.Label>
                  </Chip>
                ))}
              </View>
            </ScrollView>
          </>
        )}

        <View className="mb-2">
          <SimpleSlider
            label={t("editor.brightness")}
            value={brightness}
            min={-0.5}
            max={0.5}
            step={0.01}
            onValueChange={onBrightnessChange}
          />
          <SimpleSlider
            label={t("editor.contrast")}
            value={contrast}
            min={0.2}
            max={2.5}
            step={0.05}
            onValueChange={onContrastChange}
          />
          <SimpleSlider
            label={t("editor.mtf")}
            value={mtfMidtone}
            min={0.01}
            max={0.99}
            step={0.01}
            onValueChange={onMtfMidtoneChange}
          />
        </View>

        <Text className="text-[9px] font-semibold uppercase text-muted mb-1">
          {t("editor.curves")}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
          <View className="flex-row gap-1">
            {VIEWER_CURVE_PRESETS.map((preset) => (
              <Chip
                key={preset.key}
                size="sm"
                variant={curvePreset === preset.key ? "primary" : "secondary"}
                onPress={() => onCurvePresetChange(preset.key)}
              >
                <Chip.Label className="text-[9px]">{t(preset.labelKey)}</Chip.Label>
              </Chip>
            ))}
          </View>
        </ScrollView>

        {hduList.length > 0 && (
          <>
            <Text className="text-[9px] font-semibold uppercase text-muted mb-1">
              {t("viewer.hdu")}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row gap-1">
                {hduList.map((hdu) => {
                  const selectable = hdu.hasData && isImageHDUType(hdu.type);
                  return (
                    <Chip
                      key={hdu.index}
                      size="sm"
                      variant={currentHDU === hdu.index ? "primary" : "secondary"}
                      onPress={selectable ? () => onHDUChange(hdu.index) : undefined}
                      style={!selectable ? { opacity: 0.5 } : undefined}
                    >
                      <Chip.Label className="text-[9px]">
                        #{hdu.index} {hdu.type ?? t("common.unknown")}
                      </Chip.Label>
                    </Chip>
                  );
                })}
              </View>
            </ScrollView>
          </>
        )}

        {isDataCube && totalFrames > 1 && (
          <FrameNavigation
            currentFrame={currentFrame}
            totalFrames={totalFrames}
            onFrameChange={onFrameChange}
          />
        )}

        <View className="flex-row gap-2 mt-1">
          <Button
            size="sm"
            variant={showGrid ? "primary" : "ghost"}
            isIconOnly
            onPress={() => {
              haptics.selection();
              onToggleGrid();
            }}
            className="h-7 w-7"
          >
            <Ionicons
              name="grid-outline"
              size={14}
              className={showGrid ? "text-success" : "text-muted"}
            />
          </Button>
          <Button
            size="sm"
            variant={showCrosshair ? "primary" : "ghost"}
            isIconOnly
            onPress={() => {
              haptics.selection();
              onToggleCrosshair();
            }}
            className="h-7 w-7"
          >
            <Ionicons
              name="add-outline"
              size={14}
              className={showCrosshair ? "text-success" : "text-muted"}
            />
          </Button>
          <Button
            size="sm"
            variant={showPixelInfo ? "primary" : "ghost"}
            isIconOnly
            onPress={() => {
              haptics.selection();
              onTogglePixelInfo();
            }}
            className="h-7 w-7"
          >
            <Ionicons
              name="information-circle-outline"
              size={14}
              className={showPixelInfo ? "text-success" : "text-muted"}
            />
          </Button>
          <Button
            size="sm"
            variant={showMinimap ? "primary" : "ghost"}
            isIconOnly
            onPress={() => {
              haptics.selection();
              onToggleMinimap();
            }}
            className="h-7 w-7"
          >
            <Ionicons
              name="map-outline"
              size={14}
              className={showMinimap ? "text-success" : "text-muted"}
            />
          </Button>
        </View>
      </View>
    </View>
  );
});

interface FrameNavigationProps {
  currentFrame: number;
  totalFrames: number;
  onFrameChange: (frame: number) => void;
}

function FrameNavigation({ currentFrame, totalFrames, onFrameChange }: FrameNavigationProps) {
  const { t } = useI18n();
  const haptics = useHapticFeedback();
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const frameRef = useRef(currentFrame);

  useEffect(() => {
    frameRef.current = currentFrame;
  }, [currentFrame]);

  const stopPlayback = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const startPlayback = useCallback(() => {
    stopPlayback();
    setIsPlaying(true);
    timerRef.current = setInterval(() => {
      const next = frameRef.current + 1;
      if (next >= totalFrames) {
        onFrameChange(0);
        frameRef.current = 0;
      } else {
        onFrameChange(next);
        frameRef.current = next;
      }
    }, 200);
  }, [totalFrames, onFrameChange, stopPlayback]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <View className="flex-row items-center gap-2 mb-2">
      <Text className="text-[9px] font-semibold uppercase text-muted">{t("viewer.frame")}</Text>
      <Button
        size="sm"
        variant="ghost"
        isIconOnly
        onPress={() => {
          haptics.selection();
          if (isPlaying) stopPlayback();
          else startPlayback();
        }}
        className="h-6 w-6"
      >
        <Ionicons
          name={isPlaying ? "pause" : "play"}
          size={12}
          className={isPlaying ? "text-success" : "text-muted"}
        />
      </Button>
      <Button
        size="sm"
        variant="outline"
        onPress={() => onFrameChange(currentFrame - 1)}
        isDisabled={currentFrame <= 0 || isPlaying}
      >
        <Ionicons name="chevron-back" size={12} className="text-muted" />
      </Button>
      <Text className="text-[10px] text-foreground min-w-[40px] text-center">
        {currentFrame + 1} / {totalFrames}
      </Text>
      <Button
        size="sm"
        variant="outline"
        onPress={() => onFrameChange(currentFrame + 1)}
        isDisabled={currentFrame >= totalFrames - 1 || isPlaying}
      >
        <Ionicons name="chevron-forward" size={12} className="text-muted" />
      </Button>
    </View>
  );
}
