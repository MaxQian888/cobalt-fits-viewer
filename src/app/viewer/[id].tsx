import { View, Text, ScrollView, StatusBar } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSafeKeepAwake } from "../../hooks/common/useSafeKeepAwake";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Alert as HAlert, Button, Skeleton, Spinner, Surface, useToast } from "heroui-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useShallow } from "zustand/react/shallow";
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut } from "react-native-reanimated";
import { useI18n } from "../../i18n/useI18n";
import { useResponsiveLayout } from "../../hooks/common/useResponsiveLayout";
import { useFitsStore } from "../../stores/files/useFitsStore";
import { useViewerStore } from "../../stores/viewer/useViewerStore";
import { useSettingsStore } from "../../stores/app/useSettingsStore";
import { useFitsFile } from "../../hooks/viewer/useFitsFile";
import { useImageProcessing } from "../../hooks/viewer/useImageProcessing";
import { useViewerExport } from "../../hooks/viewer/useViewerExport";
import { useThumbnail } from "../../hooks/gallery/useThumbnail";
import { useViewerHotkeys } from "../../hooks/viewer/useViewerHotkeys";
import { useHapticFeedback } from "../../hooks/common/useHapticFeedback";
import { useImageCacheWarmup } from "../../hooks/viewer/useImageCacheWarmup";
import { useGpuRenderCapability } from "../../hooks/viewer/useGpuRenderCapability";
import { useFitsGpuSource } from "../../hooks/viewer/useFitsGpuSource";
import { useToneLutImage } from "../../hooks/viewer/useToneLutImage";
import { useGpuParitySelfCheck } from "../../hooks/viewer/useGpuParitySelfCheck";
import type { GpuParityReport } from "../../lib/viewer/gpu/parityCheck";
import { PixelInspector } from "../../components/fits/PixelInspector";
import { RegionSelectOverlay } from "../../components/fits/RegionSelectOverlay";
import {
  FitsCanvas,
  type CanvasTransform,
  type FitsCanvasHandle,
} from "../../components/fits/FitsCanvas";
import { Minimap } from "../../components/fits/Minimap";
import { LoadingOverlay } from "../../components/common/LoadingOverlay";
import { AnimatedProgressBar } from "../../components/common/AnimatedProgressBar";
import { ViewerErrorBoundary } from "../../components/common/ViewerErrorBoundary";
import { ExportDialog } from "../../components/common/ExportDialog";
import {
  DEFAULT_STRETCH_PARAMS,
  type ExportFormat,
  type FitsMetadata,
  type HistogramDiagnostics,
  type ViewerPreset,
} from "../../lib/fits/types";
import {
  computeAutoStretch,
  computePercentile,
  computeZScale,
  getHistogramClipPercents,
  getHistogramPeakValue,
  getHistogramPercentile,
} from "../../lib/utils/pixelMath";
import { useAstrometry } from "../../hooks/astrometry/useAstrometry";
import { useAstrometryStore } from "../../stores/processing/useAstrometryStore";
import { AstrometryAnnotationOverlay } from "../../components/astrometry/AstrometryAnnotationOverlay";
import { CoordinateGridOverlay } from "../../components/astrometry/CoordinateGridOverlay";
import { ConstellationOverlay } from "../../components/astrometry/ConstellationOverlay";
import { AnnotationDetailSheet } from "../../components/astrometry/AnnotationDetailSheet";
import { CompassIndicator } from "../../components/astrometry/CompassIndicator";
import { ViewerControlPanel } from "../../components/fits/ViewerControlPanel";
import { ViewerBottomSheet } from "../../components/fits/ViewerBottomSheet";
import { ViewerToolbar } from "../../components/fits/ViewerToolbar";
import { StatsOverlay } from "../../components/fits/StatsOverlay";
import { ViewerHUD } from "../../components/fits/ViewerHUD";
import { ZoomControls } from "../../components/fits/ZoomControls";
import { AstrometryBadge } from "../../components/fits/AstrometryBadge";
import { MeasurementOverlay } from "../../components/fits/MeasurementOverlay";
import { MeasurementPanel } from "../../components/fits/MeasurementPanel";
import { useMeasurement } from "../../hooks/viewer/useMeasurement";
import { shareWCS } from "../../lib/astrometry/wcsExport";
import {
  pixelToRaDec,
  formatRaFromDeg,
  formatDecFromDeg,
} from "../../lib/astrometry/wcsProjection";
import { zoomAroundCenter, computeOneToOneScale } from "../../lib/viewer/transform";
import {
  createDefaultLayerVisibility,
  getVisibleTypes,
} from "../../components/astrometry/AnnotationLayerControls";
import type { AstrometryAnnotationType, AstrometryAnnotation } from "../../lib/astrometry/types";
import { toViewerPreset } from "../../lib/viewer/model";
import { getColormapLabel, getStretchLabel } from "../../lib/viewer/labels";
import {
  clampViewerRenderMode,
  getDefaultViewerRenderMode,
  getSupportedViewerRenderModes,
} from "../../lib/viewer/renderMode";
import { rgbChannelsToLuminance } from "../../lib/viewer/rendering";
import { canUseScientificFitsExport } from "../../lib/converter/exportCore";
import { normalizeProcessingPipelineSnapshot } from "../../lib/processing/recipe";
import { isVideoFile } from "../../lib/media/routing";
import { resolveComparePair } from "../../lib/viewer/compareRouting";
import { shouldUseLandscapeSplitPane } from "../../lib/layout/landscapeRules";

// 8-bit 栅格图归一化后的固定值域（模块级常量，保证引用稳定不触发重建）。
const RASTER_UNIT_EXTENT: readonly [number, number] = [0, 1];

export default function ViewerDetailScreen() {
  useSafeKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { layoutMode, isLandscape, sidePanelWidth } = useResponsiveLayout();
  const useLandscapeSplitLayout = shouldUseLandscapeSplitPane(layoutMode);
  const insets = useSafeAreaInsets();

  const file = useFitsStore((s) => s.files.find((f) => f.id === (id ?? "")));
  const updateFile = useFitsStore((s) => s.updateFile);
  const allFiles = useFitsStore((s) => s.files);
  const { prevId, nextId } = useMemo(() => {
    if (!id) return { prevId: null, nextId: null };
    const idx = allFiles.findIndex((f) => f.id === id);
    if (idx === -1) return { prevId: null, nextId: null };
    return {
      prevId: idx > 0 ? allFiles[idx - 1].id : null,
      nextId: idx < allFiles.length - 1 ? allFiles[idx + 1].id : null,
    };
  }, [allFiles, id]);
  const compareIds = useMemo(() => {
    if (!id) return [];
    return resolveComparePair(id, allFiles, file?.derivedFromId);
  }, [allFiles, file?.derivedFromId, id]);
  const canCompare = compareIds.length >= 2;
  const isVideo = file ? isVideoFile(file) : false;

  // Display parameters — grouped to reduce re-renders
  const {
    renderMode,
    stretch,
    stretchParams,
    colormap,
    blackPoint,
    whitePoint,
    gamma,
    midtone,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
  } = useViewerStore(
    useShallow((s) => ({
      renderMode: s.renderMode,
      stretch: s.stretch,
      stretchParams: s.stretchParams,
      colormap: s.colormap,
      blackPoint: s.blackPoint,
      whitePoint: s.whitePoint,
      gamma: s.gamma,
      midtone: s.midtone,
      outputBlack: s.outputBlack,
      outputWhite: s.outputWhite,
      brightness: s.brightness,
      contrast: s.contrast,
      mtfMidtone: s.mtfMidtone,
      curvePreset: s.curvePreset,
    })),
  );

  // Display parameter setters (stable references)
  const setRenderMode = useViewerStore((s) => s.setRenderMode);
  const setStretch = useViewerStore((s) => s.setStretch);
  const setStretchParams = useViewerStore((s) => s.setStretchParams);
  const setColormap = useViewerStore((s) => s.setColormap);
  const setBlackPoint = useViewerStore((s) => s.setBlackPoint);
  const setWhitePoint = useViewerStore((s) => s.setWhitePoint);
  const setGamma = useViewerStore((s) => s.setGamma);
  const setBrightness = useViewerStore((s) => s.setBrightness);
  const setContrast = useViewerStore((s) => s.setContrast);
  const setMtfMidtone = useViewerStore((s) => s.setMtfMidtone);
  const setCurvePreset = useViewerStore((s) => s.setCurvePreset);
  const setMidtone = useViewerStore((s) => s.setMidtone);
  const setOutputBlack = useViewerStore((s) => s.setOutputBlack);
  const setOutputWhite = useViewerStore((s) => s.setOutputWhite);
  const resetLevels = useViewerStore((s) => s.resetLevels);
  const regionSelection = useViewerStore((s) => s.regionSelection);
  const setRegionSelection = useViewerStore((s) => s.setRegionSelection);

  // Overlay toggles — grouped
  const { showGrid, showCrosshair, showPixelInfo, showMinimap, showHud } = useViewerStore(
    useShallow((s) => ({
      showGrid: s.showGrid,
      showCrosshair: s.showCrosshair,
      showPixelInfo: s.showPixelInfo,
      showMinimap: s.showMiniMap,
      showHud: s.showHud,
    })),
  );
  const toggleGrid = useViewerStore((s) => s.toggleGrid);
  const toggleCrosshair = useViewerStore((s) => s.toggleCrosshair);
  const togglePixelInfo = useViewerStore((s) => s.togglePixelInfo);
  const toggleMinimap = useViewerStore((s) => s.toggleMiniMap);
  const toggleHud = useViewerStore((s) => s.toggleHud);
  const initFromSettings = useViewerStore((s) => s.initFromSettings);

  const defaultHistogramMode = useSettingsStore((s) => s.defaultHistogramMode);
  const settingsHistogramHeight = useSettingsStore((s) => s.histogramHeight);
  const settingsDebounce = useSettingsStore((s) => s.imageProcessingDebounce);
  const viewerPreloadNeighbors = useSettingsStore((s) => s.viewerPreloadNeighbors);
  const viewerPreloadRadius = useSettingsStore((s) => s.viewerPreloadRadius);
  const frameClassificationConfig = useSettingsStore((s) => s.frameClassificationConfig);
  const pixelInfoDecimalPlaces = useSettingsStore((s) => s.pixelInfoDecimalPlaces);
  const settingsGridColor = useSettingsStore((s) => s.gridColor);
  const settingsGridOpacity = useSettingsStore((s) => s.gridOpacity);
  const settingsCrosshairColor = useSettingsStore((s) => s.crosshairColor);
  const settingsCrosshairOpacity = useSettingsStore((s) => s.crosshairOpacity);
  const settingsMinScale = useSettingsStore((s) => s.canvasMinScale);
  const settingsMaxScale = useSettingsStore((s) => s.canvasMaxScale);
  const settingsDoubleTapScale = useSettingsStore((s) => s.canvasDoubleTapScale);
  const settingsPinchSensitivity = useSettingsStore((s) => s.canvasPinchSensitivity);
  const settingsPinchOverzoomFactor = useSettingsStore((s) => s.canvasPinchOverzoomFactor);
  const settingsPanRubberBandFactor = useSettingsStore((s) => s.canvasPanRubberBandFactor);
  const settingsWheelZoomSensitivity = useSettingsStore((s) => s.canvasWheelZoomSensitivity);
  const defaultExportFormat = useSettingsStore((s) => s.defaultExportFormat);
  const useHighQualityPreview = useSettingsStore((s) => s.useHighQualityPreview);
  const autoStretchOnOpen = useSettingsStore((s) => s.autoStretchOnOpen);
  const imageProcessingProfile = useSettingsStore((s) => s.imageProcessingProfile);
  const viewerApplyEditorRecipe = useSettingsStore((s) => s.viewerApplyEditorRecipe);
  const haptics = useHapticFeedback();
  const { toast } = useToast();
  const activeViewerRecipe = useMemo(() => {
    if (!viewerApplyEditorRecipe || !file?.editorRecipe) return null;
    return normalizeProcessingPipelineSnapshot(
      file.editorRecipe,
      file.editorRecipe.profile ?? "legacy",
    );
  }, [file?.editorRecipe, viewerApplyEditorRecipe]);
  const viewerPipelineProfile = activeViewerRecipe ? undefined : imageProcessingProfile;

  // Cursor & frame — grouped
  const { cursorX, cursorY, currentFrame, totalFrames, currentHDU } = useViewerStore(
    useShallow((s) => ({
      cursorX: s.cursorX,
      cursorY: s.cursorY,
      currentFrame: s.currentFrame,
      totalFrames: s.totalFrames,
      currentHDU: s.currentHDU,
    })),
  );
  const setCursorPosition = useViewerStore((s) => s.setCursorPosition);
  const setCurrentFrame = useViewerStore((s) => s.setCurrentFrame);
  const setTotalFrames = useViewerStore((s) => s.setTotalFrames);
  const setCurrentHDU = useViewerStore((s) => s.setCurrentHDU);

  const {
    metadata,
    headers,
    comments,
    history,
    pixels,
    rgbChannels,
    sourceBuffer,
    dimensions,
    hduList,
    isDownsampledStream,
    isLoading: isFitsLoading,
    progress: fitsLoadProgress,
    error: fitsError,
    loadFromPath,
    loadFrame,
    reset: resetFits,
  } = useFitsFile();

  const {
    rgbaData,
    displayWidth,
    displayHeight,
    histogram,
    rgbHistogram,
    regionHistogram,
    processImageSource,
    processImagePreviewSource,
    processImagePreviewOnlySource,
    getStatsAndHistogram,
    getRegionHistogram,
    clearRegionHistogram,
    stats,
    regionStats,
    processingError,
    reset: resetImageProcessing,
  } = useImageProcessing();

  const { generateThumbnailAsync } = useThumbnail();
  const renderModeTouchedRef = useRef(false);
  const supportedRenderModes = useMemo(
    () => getSupportedViewerRenderModes({ rgbChannels }),
    [rgbChannels],
  );
  const showRenderModeToggle = supportedRenderModes.length > 1;
  const handleRenderModeChange = useCallback(
    (mode: "scientific-luminance" | "true-color") => {
      renderModeTouchedRef.current = true;
      setRenderMode(mode);
    },
    [setRenderMode],
  );

  useEffect(() => {
    if (!file) return;
    const sourceType = (metadata?.sourceType ?? file.sourceType) as "fits" | "raster" | undefined;
    const next = renderModeTouchedRef.current
      ? clampViewerRenderMode(renderMode, {
          sourceType: sourceType ?? null,
          rgbChannels,
        })
      : getDefaultViewerRenderMode({
          sourceType: sourceType ?? null,
          rgbChannels,
        });
    if (next !== renderMode) {
      setRenderMode(next);
    }
  }, [file, metadata?.sourceType, rgbChannels, renderMode, setRenderMode]);

  const luminanceCacheRef = useRef<{
    channels: typeof rgbChannels;
    width: number;
    height: number;
    pixels: Float32Array;
  } | null>(null);
  const analysisPixels = useMemo(() => {
    if (!dimensions || metadata?.sourceType !== "fits" || !rgbChannels) return pixels;
    const cached = luminanceCacheRef.current;
    if (
      cached &&
      cached.channels === rgbChannels &&
      cached.width === dimensions.width &&
      cached.height === dimensions.height
    ) {
      return cached.pixels;
    }
    const luma = rgbChannelsToLuminance(rgbChannels, dimensions.width, dimensions.height);
    luminanceCacheRef.current = {
      channels: rgbChannels,
      width: dimensions.width,
      height: dimensions.height,
      pixels: luma,
    };
    return luma;
  }, [dimensions, metadata?.sourceType, pixels, rgbChannels]);

  // --- GPU shader rendering path ---
  // When eligible, the main canvas renders via Skia RuntimeEffect (data texture +
  // tone LUT) so stretch/level changes are real-time. The JS pipeline then only
  // produces a small (<=512px) buffer for the minimap and thumbnail.
  const gpuCapable = useGpuRenderCapability();
  const viewerRecipeEnabled =
    !!activeViewerRecipe &&
    (activeViewerRecipe.scientificNodes.length > 0 || activeViewerRecipe.colorNodes.length > 0);
  const gpuRenderMode: "luminance" | "true-color" =
    renderMode === "true-color" ? "true-color" : "luminance";
  const isRasterSource = metadata?.sourceType === "raster";
  const gpuEligible =
    gpuCapable &&
    !!dimensions &&
    (metadata?.sourceType === "fits" || isRasterSource) &&
    (gpuRenderMode === "true-color" ? !!rgbChannels : !viewerRecipeEnabled && !!analysisPixels);
  const gpuSource = useFitsGpuSource({
    enabled: gpuEligible,
    mode: gpuRenderMode,
    pixels: gpuRenderMode === "luminance" ? analysisPixels : null,
    rgbChannels: gpuRenderMode === "true-color" ? (rgbChannels ?? null) : null,
    width: dimensions?.width ?? 0,
    height: dimensions?.height ?? 0,
    // 8-bit 栅格图值域恒为 [0,1]，跳过全图 min/max 扫描。
    knownExtent: isRasterSource ? RASTER_UNIT_EXTENT : null,
  });
  const gpuLutImage = useToneLutImage({
    enabled: gpuEligible,
    mode: gpuRenderMode,
    source: gpuSource,
    pixels: gpuRenderMode === "luminance" ? analysisPixels : null,
    rgbChannels: gpuRenderMode === "true-color" ? (rgbChannels ?? null) : null,
    width: dimensions?.width ?? 0,
    height: dimensions?.height ?? 0,
    // 与 CPU 路径一致：栅格图 true-color 渲染固定 linear（见 renderTrueColorFromRgbChannels）。
    stretch: isRasterSource && gpuRenderMode === "true-color" ? "linear" : stretch,
    stretchParams,
    blackPoint,
    whitePoint,
    gamma,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
    colormap,
    profile: viewerPipelineProfile ?? activeViewerRecipe?.profile,
  });
  const gpuActive = gpuEligible && !!gpuSource && !!gpuLutImage;
  // GPU mode renders at full source resolution; the JS path renders at the
  // (possibly downsampled) display buffer resolution. Overlays must agree.
  const renderWidth = dimensions
    ? gpuActive
      ? dimensions.width
      : displayWidth || dimensions.width
    : 0;
  const renderHeight = dimensions
    ? gpuActive
      ? dimensions.height
      : displayHeight || dimensions.height
    : 0;

  // Progressive loading phase: 0=reading, 1=parsing, 2=rendering
  const loadingPhase = useMemo(() => {
    if (isFitsLoading) return fitsLoadProgress.phase === "reading" ? 0 : 1;
    return 2;
  }, [isFitsLoading, fitsLoadProgress.phase]);
  // Measurable percent (streaming loads of very large files); null otherwise.
  const loadingPercent = isFitsLoading ? fitsLoadProgress.percent : null;

  const histogramInputRange = useMemo(() => {
    if (!analysisPixels) return null;

    if (stretch === "zscale") {
      const contrastRaw = stretchParams?.zscaleContrast ?? DEFAULT_STRETCH_PARAMS.zscaleContrast;
      const contrast = Number.isFinite(contrastRaw)
        ? Math.max(0.01, Math.min(10, contrastRaw))
        : DEFAULT_STRETCH_PARAMS.zscaleContrast;
      const { z1, z2 } = computeZScale(analysisPixels, 1000, contrast);
      if (Number.isFinite(z1) && Number.isFinite(z2) && z1 !== z2) {
        return z1 < z2 ? { min: z1, max: z2 } : { min: z2, max: z1 };
      }
    }

    if (stretch === "percentile") {
      let lowRaw = stretchParams?.percentileLow ?? DEFAULT_STRETCH_PARAMS.percentileLow;
      let highRaw = stretchParams?.percentileHigh ?? DEFAULT_STRETCH_PARAMS.percentileHigh;
      if (!Number.isFinite(lowRaw)) lowRaw = DEFAULT_STRETCH_PARAMS.percentileLow;
      if (!Number.isFinite(highRaw)) highRaw = DEFAULT_STRETCH_PARAMS.percentileHigh;
      let low = Math.max(0, Math.min(100, lowRaw));
      let high = Math.max(0, Math.min(100, highRaw));
      if (low >= high) {
        low = Math.min(low, 99);
        high = Math.max(Math.min(100, high), low + 1);
        if (high > 100) {
          high = 100;
          low = Math.min(99, high - 1);
        }
      }
      const { z1, z2 } = computePercentile(analysisPixels, low, high);
      if (Number.isFinite(z1) && Number.isFinite(z2) && z1 !== z2) {
        return z1 < z2 ? { min: z1, max: z2 } : { min: z2, max: z1 };
      }
    }

    if (
      stats &&
      Number.isFinite(stats.min) &&
      Number.isFinite(stats.max) &&
      stats.min !== stats.max
    ) {
      return stats.min < stats.max
        ? { min: stats.min, max: stats.max }
        : { min: stats.max, max: stats.min };
    }

    const edges = histogram?.edges;
    const edgeMin = edges?.[0];
    const edgeMax = edges && edges.length > 0 ? edges[edges.length - 1] : undefined;
    if (
      typeof edgeMin === "number" &&
      typeof edgeMax === "number" &&
      Number.isFinite(edgeMin) &&
      Number.isFinite(edgeMax) &&
      edgeMin !== edgeMax
    ) {
      return edgeMin < edgeMax ? { min: edgeMin, max: edgeMax } : { min: edgeMax, max: edgeMin };
    }

    return null;
  }, [analysisPixels, stretch, stretchParams, stats, histogram?.edges]);

  const histogramDiagnostics = useMemo<HistogramDiagnostics | null>(() => {
    if (!histogram || histogram.counts.length === 0 || histogram.edges.length < 2) {
      return null;
    }

    const edge0 = histogram.edges[0];
    const edgeLast = histogram.edges[histogram.edges.length - 1];
    if (!Number.isFinite(edge0) || !Number.isFinite(edgeLast)) return null;

    const globalMin = Math.min(edge0, edgeLast);
    const globalMax = Math.max(edge0, edgeLast);

    const hasInputRange =
      histogramInputRange != null &&
      Number.isFinite(histogramInputRange.min) &&
      Number.isFinite(histogramInputRange.max) &&
      histogramInputRange.min !== histogramInputRange.max;

    const inputMin = hasInputRange
      ? Math.min(histogramInputRange.min, histogramInputRange.max)
      : globalMin;
    const inputMax = hasInputRange
      ? Math.max(histogramInputRange.min, histogramInputRange.max)
      : globalMax;
    const inputSpan = inputMax - inputMin;
    const hasInputSpan = Number.isFinite(inputSpan) && inputSpan > 0;

    const blackValue =
      inputMin + Math.max(0, Math.min(1, blackPoint)) * (hasInputSpan ? inputSpan : 1);
    const whiteValue =
      inputMin + Math.max(0, Math.min(1, whitePoint)) * (hasInputSpan ? inputSpan : 1);

    const { lowPercent, highPercent } = getHistogramClipPercents(
      histogram.counts,
      histogram.edges,
      blackValue,
      whiteValue,
    );

    return {
      p1: getHistogramPercentile(histogram.counts, histogram.edges, 1),
      p50: getHistogramPercentile(histogram.counts, histogram.edges, 50),
      p99: getHistogramPercentile(histogram.counts, histogram.edges, 99),
      peakValue: getHistogramPeakValue(histogram.counts, histogram.edges),
      clipLowPercent: lowPercent,
      clipHighPercent: highPercent,
      isApproximate: (pixels?.length ?? 0) > 2_000_000,
    };
  }, [histogram, histogramInputRange, blackPoint, whitePoint, pixels?.length]);

  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRegionSelectActive, setIsRegionSelectActive] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showAstrometryResult, setShowAstrometryResult] = useState(false);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [annotationLayerVisibility, setAnnotationLayerVisibility] = useState(
    createDefaultLayerVisibility,
  );
  const [showCoordinateGrid, setShowCoordinateGrid] = useState(false);
  const [showConstellations, setShowConstellations] = useState(false);
  const [selectedAnnotation, setSelectedAnnotation] = useState<AstrometryAnnotation | null>(null);
  const [importedCalibration, setImportedCalibration] = useState<
    import("../../lib/astrometry/types").AstrometryCalibration | null
  >(null);

  const visibleAnnotationTypes = useMemo(
    () => getVisibleTypes(annotationLayerVisibility),
    [annotationLayerVisibility],
  );

  const [exportFormat, setExportFormat] = useState<ExportFormat>(defaultExportFormat);
  const canvasGestureConfig = useMemo(
    () => ({
      pinchSensitivity: settingsPinchSensitivity,
      pinchOverzoomFactor: settingsPinchOverzoomFactor,
      panRubberBandFactor: settingsPanRubberBandFactor,
      wheelZoomSensitivity: settingsWheelZoomSensitivity,
    }),
    [
      settingsPanRubberBandFactor,
      settingsPinchOverzoomFactor,
      settingsPinchSensitivity,
      settingsWheelZoomSensitivity,
    ],
  );

  // Astrometry integration
  const { submitFile: astrometrySubmit, config: astrometryConfig } = useAstrometry();
  const allAstrometryJobs = useAstrometryStore((s) => s.jobs);
  const astrometryJobs = useMemo(
    () => allAstrometryJobs.filter((j) => j.fileId === (id ?? "")),
    [allAstrometryJobs, id],
  );
  const latestSolvedJob = astrometryJobs.find((j) => j.status === "success" && j.result);
  const activeAstrometryJob = astrometryJobs.find(
    (j) => j.status === "uploading" || j.status === "submitted" || j.status === "solving",
  );

  // Measurement tool (needs calibration which is computed later, so we pass undefined initially)
  const measurement = useMeasurement(latestSolvedJob?.result?.calibration ?? file?.wcsCalibration);
  // handlePixelTap 只依赖这两个成员；依赖整个 measurement 对象（每次渲染新建）
  // 会让 onPixelTap 引用永不稳定，击穿 FitsCanvas 的 memo。
  const measurementIsActive = measurement.isActive;
  const measurementAddPoint = measurement.addPoint;

  const exportSource = useMemo(
    () => ({
      sourceType: metadata?.sourceType,
      sourceFormat: metadata?.sourceFormat,
      sourceFileId: file?.id,
      originalBuffer: sourceBuffer,
      scientificPixels: pixels,
      rgbChannels,
      metadata: metadata ?? undefined,
      headerKeywords: headers,
      comments,
      history,
      starAnnotations: file?.starAnnotations?.points ?? [],
      astrometryAnnotations: latestSolvedJob?.result?.annotations ?? [],
    }),
    [
      file?.id,
      file?.starAnnotations?.points,
      sourceBuffer,
      pixels,
      rgbChannels,
      metadata,
      headers,
      comments,
      history,
      latestSolvedJob?.result?.annotations,
    ],
  );
  const fitsScientificAvailable = useMemo(
    () => canUseScientificFitsExport(exportSource),
    [exportSource],
  );

  const closeExportDialog = useCallback(() => setShowExport(false), []);
  const {
    isExporting,
    exportPhase,
    handleExport,
    handleShare,
    handleSaveToDevice,
    handleCopyToClipboard,
    handlePrint,
    handlePrintToPdf,
  } = useViewerExport({
    rgbaData,
    width: dimensions?.width,
    height: dimensions?.height,
    filename: file?.filename ?? "fits",
    format: exportFormat,
    source: exportSource,
    onDone: closeExportDialog,
  });
  const prevPixelsRef = useRef<{
    pixels: typeof pixels;
    rgbChannels: typeof rgbChannels;
    renderMode: typeof renderMode;
  } | null>(null);
  const regionHistogramDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [canvasTransform, setCanvasTransform] = useState<CanvasTransform>({
    scale: 1,
    translateX: 0,
    translateY: 0,
    canvasWidth: 0,
    canvasHeight: 0,
  });
  const canvasRef = useRef<FitsCanvasHandle>(null);
  // Ref 镜像最新 transform：缩放/平移处理器从这里读值即可保持引用稳定，
  // 不随每次 transform 通知重建（否则 web 热键监听等会高频重挂）。
  const canvasTransformRef = useRef<CanvasTransform>(canvasTransform);
  const handleTransformChange = useCallback((t: CanvasTransform) => {
    canvasTransformRef.current = t;
    setCanvasTransform(t);
  }, []);

  useEffect(() => {
    StatusBar.setHidden(isLandscape || isFullscreen, "fade");
    return () => {
      StatusBar.setHidden(false, "fade");
    };
  }, [isLandscape, isFullscreen]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  const toggleFavorite = useFitsStore((s) => s.toggleFavorite);

  const handleSolveThis = useCallback(() => {
    if (!astrometryConfig.apiKey) {
      toast.show({ variant: "danger", label: t("astrometry.noApiKey") });
      return;
    }
    if (!id) return;
    astrometrySubmit(id);
    haptics.notify();
  }, [astrometryConfig.apiKey, id, astrometrySubmit, haptics, toast, t]);

  const handleImportWCS = useCallback(async () => {
    try {
      const DocumentPicker = await import("expo-document-picker");
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const { readFileAsArrayBuffer } = await import("../../lib/utils/fileManager");
      const buffer = await readFileAsArrayBuffer(asset.uri);
      const { parseWCSFile } = await import("../../lib/astrometry/wcsFileParser");
      const cal = parseWCSFile(buffer);
      if (cal) {
        setImportedCalibration(cal);
        setShowCoordinateGrid(true);
        haptics.notify();
        toast.show({ variant: "success", label: t("astrometry.wcsImportSuccess") });
      } else {
        toast.show({ variant: "danger", label: t("astrometry.wcsImportFailed") });
      }
    } catch {
      toast.show({ variant: "danger", label: t("astrometry.wcsImportFailed") });
    }
  }, [haptics, toast, t]);

  const handleViewerExportWCS = useCallback(async () => {
    if (!latestSolvedJob?.result || !file) return;
    try {
      const shared = await shareWCS(latestSolvedJob.result, file.filename);
      if (shared) {
        haptics.notify();
      }
    } catch {
      toast.show({ variant: "danger", label: t("viewer.exportFailed") });
    }
  }, [latestSolvedJob, file, haptics, toast, t]);

  const navigateTo = useCallback(
    (fileId: string) => {
      router.replace(`/viewer/${fileId}`);
    },
    [router],
  );

  // 传给 memo 化子组件（FitsCanvas / Minimap / ZoomControls）的回调必须
  // 引用稳定，否则每次屏幕重渲染都会击穿 memo。
  const handleSwipeToNext = useCallback(() => {
    if (nextId) navigateTo(nextId);
  }, [nextId, navigateTo]);

  const handleSwipeToPrev = useCallback(() => {
    if (prevId) navigateTo(prevId);
  }, [prevId, navigateTo]);

  const handleMinimapNavigate = useCallback((tx: number, ty: number) => {
    canvasRef.current?.setTransform(tx, ty);
  }, []);

  const handleSetTransform = useCallback((tx: number, ty: number, s?: number) => {
    canvasRef.current?.setTransform(tx, ty, s);
  }, []);

  const navigateToAstrometryResult = useCallback(
    (jobId: string) => {
      router.push(`/astrometry/result/${jobId}`);
    },
    [router],
  );

  const clamp01 = useCallback((value: number) => Math.max(0, Math.min(1, value)), []);

  const handleBlackPointChange = useCallback(
    (value: number) => {
      const next = Math.min(clamp01(value), Math.max(0, whitePoint - 0.01));
      setBlackPoint(next);
    },
    [clamp01, whitePoint, setBlackPoint],
  );

  const handleWhitePointChange = useCallback(
    (value: number) => {
      const next = Math.max(clamp01(value), Math.min(1, blackPoint + 0.01));
      setWhitePoint(next);
    },
    [clamp01, blackPoint, setWhitePoint],
  );

  const handleOutputBlackChange = useCallback(
    (value: number) => {
      const next = Math.min(clamp01(value), Math.max(0, outputWhite - 0.01));
      setOutputBlack(next);
    },
    [clamp01, outputWhite, setOutputBlack],
  );

  const handleOutputWhiteChange = useCallback(
    (value: number) => {
      const next = Math.max(clamp01(value), Math.min(1, outputBlack + 0.01));
      setOutputWhite(next);
    },
    [clamp01, outputBlack, setOutputWhite],
  );

  const applyViewerPreset = useCallback(
    (preset: ViewerPreset) => {
      const a = preset.adjustments;
      setStretch(a.stretch);
      setStretchParams(a.stretchParams ?? {});
      setColormap(a.colormap);
      handleBlackPointChange(a.blackPoint);
      handleWhitePointChange(a.whitePoint);
      setGamma(a.gamma);
      setMidtone(a.midtone);
      handleOutputBlackChange(a.outputBlack);
      handleOutputWhiteChange(a.outputWhite);
      setBrightness(a.brightness);
      setContrast(a.contrast);
      setMtfMidtone(a.mtfMidtone);
      setCurvePreset(a.curvePreset);
      const o = preset.overlays;
      if (showGrid !== o.showGrid) toggleGrid();
      if (showCrosshair !== o.showCrosshair) toggleCrosshair();
      if (showPixelInfo !== o.showPixelInfo) togglePixelInfo();
      if (showMinimap !== o.showMinimap) toggleMinimap();
    },
    [
      setStretch,
      setStretchParams,
      setColormap,
      handleBlackPointChange,
      handleWhitePointChange,
      setGamma,
      setMidtone,
      handleOutputBlackChange,
      handleOutputWhiteChange,
      setBrightness,
      setContrast,
      setMtfMidtone,
      setCurvePreset,
      showGrid,
      showCrosshair,
      showPixelInfo,
      showMinimap,
      toggleGrid,
      toggleCrosshair,
      togglePixelInfo,
      toggleMinimap,
    ],
  );

  const handleSaveViewerPreset = useCallback(() => {
    if (!file) return;
    const preset = toViewerPreset(
      {
        stretch,
        stretchParams,
        colormap,
        blackPoint,
        whitePoint,
        gamma,
        midtone,
        outputBlack,
        outputWhite,
        brightness,
        contrast,
        mtfMidtone,
        curvePreset,
      },
      { showGrid, showCrosshair, showPixelInfo, showMinimap },
    );
    updateFile(file.id, { viewerPreset: preset });
    haptics.notify();
  }, [
    file,
    stretch,
    stretchParams,
    colormap,
    blackPoint,
    whitePoint,
    gamma,
    midtone,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
    showGrid,
    showCrosshair,
    showPixelInfo,
    showMinimap,
    updateFile,
    haptics,
  ]);

  const handleResetToSaved = useCallback(() => {
    if (file?.viewerPreset) {
      applyViewerPreset(file.viewerPreset);
      return;
    }
    initFromSettings();
  }, [file?.viewerPreset, applyViewerPreset, initFromSettings]);

  const handleResetView = useCallback(() => {
    canvasRef.current?.resetView();
  }, []);

  const handleZoomIn = useCallback(() => {
    const t = canvasTransformRef.current;
    const target = t.scale * 1.5;
    const { x, y } = zoomAroundCenter(
      t.scale,
      target,
      t.translateX,
      t.translateY,
      t.canvasWidth,
      t.canvasHeight,
    );
    canvasRef.current?.setTransform(x, y, target);
  }, []);

  const handleZoomOut = useCallback(() => {
    const t = canvasTransformRef.current;
    const target = t.scale / 1.5;
    const { x, y } = zoomAroundCenter(
      t.scale,
      target,
      t.translateX,
      t.translateY,
      t.canvasWidth,
      t.canvasHeight,
    );
    canvasRef.current?.setTransform(x, y, target);
  }, []);

  const handleOneToOne = useCallback(() => {
    const dims = dimensions;
    const t = canvasTransformRef.current;
    if (!dims || t.canvasWidth <= 0 || t.canvasHeight <= 0) return;
    const imgW = renderWidth || dims.width;
    const imgH = renderHeight || dims.height;
    const target = computeOneToOneScale(imgW, imgH, t.canvasWidth, t.canvasHeight);
    const { x, y } = zoomAroundCenter(
      t.scale,
      target,
      t.translateX,
      t.translateY,
      t.canvasWidth,
      t.canvasHeight,
    );
    canvasRef.current?.setTransform(x, y, target);
  }, [dimensions, renderWidth, renderHeight]);

  const handlePan = useCallback((dx: number, dy: number) => {
    const t = canvasTransformRef.current;
    canvasRef.current?.setTransform(t.translateX + dx, t.translateY + dy);
  }, []);

  useViewerHotkeys({
    enabled: !isFullscreen,
    onZoomIn: handleZoomIn,
    onZoomOut: handleZoomOut,
    onResetView: handleResetView,
    onToggleGrid: toggleGrid,
    onToggleCrosshair: toggleCrosshair,
    onToggleMinimap: toggleMinimap,
    onTogglePixelInfo: togglePixelInfo,
    onOneToOne: handleOneToOne,
    onFit: handleResetView,
    onPan: handlePan,
  });

  const zoomControlsBottomOffset = useMemo(() => {
    if (isFullscreen) return Math.max(insets.bottom + 12, 16);
    if (isLandscape) return Math.max(insets.bottom + 12, 12);
    if (showControls) return insets.bottom + 86;
    return Math.max(insets.bottom + 14, 14);
  }, [insets.bottom, isFullscreen, isLandscape, showControls]);

  useEffect(() => {
    if (!id || !isVideo) return;
    router.replace(`/video/${id}`);
  }, [id, isVideo, router]);

  // --- Pixel tap handler ---
  const handlePixelTap = useCallback(
    (x: number, y: number) => {
      if (!dimensions) return;
      const idx = y * dimensions.width + x;
      const val =
        analysisPixels?.[idx] ??
        (rgbChannels
          ? rgbChannels.r[idx] * 0.2126 + rgbChannels.g[idx] * 0.7152 + rgbChannels.b[idx] * 0.0722
          : null) ??
        pixels?.[idx] ??
        null;
      setCursorPosition(x, y, val);

      // Route to measurement tool when active
      if (measurementIsActive) {
        measurementAddPoint(x, y);
        return;
      }

      // Hit-test annotations: find nearest annotation within 30px radius
      if (showAnnotations && latestSolvedJob?.result?.annotations) {
        const HIT_RADIUS = 30; // pixels in source space
        let nearest: AstrometryAnnotation | null = null;
        let nearestDist = HIT_RADIUS;
        for (const ann of latestSolvedJob.result.annotations) {
          if (visibleAnnotationTypes && !visibleAnnotationTypes.includes(ann.type)) continue;
          const dx = ann.pixelx - x;
          const dy = ann.pixely - y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < nearestDist) {
            nearestDist = dist;
            nearest = ann;
          }
        }
        setSelectedAnnotation(nearest);
      }
    },
    [
      analysisPixels,
      pixels,
      rgbChannels,
      dimensions,
      setCursorPosition,
      measurementIsActive,
      measurementAddPoint,
      showAnnotations,
      latestSolvedJob,
      visibleAnnotationTypes,
    ],
  );

  // --- Midtone change handler (converts midtone position to gamma) ---
  const handleMidtoneChange = useCallback(
    (value: number) => {
      setMidtone(value);
      // Convert midtone slider position to gamma: gamma = log(m) / log(0.5)
      if (value > 0.001 && value < 0.999) {
        const newGamma = Math.log(value) / Math.log(0.5);
        setGamma(Math.max(0.1, Math.min(5, newGamma)));
      }
    },
    [setMidtone, setGamma],
  );

  // --- Auto stretch handler ---
  const handleAutoStretch = useCallback(() => {
    if (!analysisPixels) return;
    const { blackPoint, whitePoint, midtone } = computeAutoStretch(analysisPixels);

    let bp = Number.isFinite(blackPoint) ? clamp01(blackPoint) : 0;
    let wp = Number.isFinite(whitePoint) ? clamp01(whitePoint) : 1;
    if (bp > wp) {
      const tmp = bp;
      bp = wp;
      wp = tmp;
    }
    // Ensure a usable span to avoid a flat render and keep UI handles valid.
    if (wp - bp < 0.01) {
      const mid = (bp + wp) / 2;
      bp = clamp01(mid - 0.005);
      wp = clamp01(mid + 0.005);
      if (wp - bp < 0.01) {
        bp = 0;
        wp = 1;
      }
    }

    setBlackPoint(bp);
    setWhitePoint(wp);

    const safeMidtone = Number.isFinite(midtone) ? Math.max(0.001, Math.min(0.999, midtone)) : 0.5;
    handleMidtoneChange(safeMidtone);
    setStretch("asinh");
  }, [analysisPixels, handleMidtoneChange, clamp01, setBlackPoint, setStretch, setWhitePoint]);

  const handleApplyQuickPreset = useCallback(
    (preset: "auto" | "linearReset" | "deepSky" | "moonPlanet") => {
      haptics.selection();
      if (preset === "auto") {
        handleAutoStretch();
        return;
      }

      if (preset === "linearReset") {
        setStretch("linear");
        setColormap("grayscale");
        handleBlackPointChange(0);
        handleWhitePointChange(1);
        handleOutputBlackChange(0);
        handleOutputWhiteChange(1);
        setMidtone(0.5);
        setBrightness(0);
        setContrast(1);
        setMtfMidtone(0.25);
        setCurvePreset("linear");
        return;
      }

      if (preset === "deepSky") {
        if (analysisPixels) handleAutoStretch();
        setStretch("asinh");
        setColormap("grayscale");
        handleOutputBlackChange(0.02);
        handleOutputWhiteChange(0.98);
        setBrightness(0.01);
        setContrast(1.15);
        setMtfMidtone(0.3);
        setCurvePreset("sCurve");
        return;
      }

      setStretch("sqrt");
      setColormap("grayscale");
      handleBlackPointChange(0.02);
      handleWhitePointChange(0.9);
      handleOutputBlackChange(0);
      handleOutputWhiteChange(1);
      setBrightness(0);
      setContrast(1.25);
      setMtfMidtone(0.45);
      setCurvePreset("highContrast");
    },
    [
      haptics,
      analysisPixels,
      handleAutoStretch,
      setStretch,
      setColormap,
      handleBlackPointChange,
      handleWhitePointChange,
      handleOutputBlackChange,
      handleOutputWhiteChange,
      setMidtone,
      setBrightness,
      setContrast,
      setMtfMidtone,
      setCurvePreset,
    ],
  );

  // --- Region selection handlers ---
  const clearPendingRegionHistogram = useCallback(() => {
    if (regionHistogramDebounceRef.current) {
      clearTimeout(regionHistogramDebounceRef.current);
      regionHistogramDebounceRef.current = null;
    }
  }, []);

  const handleToggleRegionSelect = useCallback(() => {
    if (isRegionSelectActive) {
      clearPendingRegionHistogram();
      setIsRegionSelectActive(false);
      setRegionSelection(null);
      clearRegionHistogram();
    } else {
      setIsRegionSelectActive(true);
    }
  }, [isRegionSelectActive, clearPendingRegionHistogram, setRegionSelection, clearRegionHistogram]);

  const handleRegionChange = useCallback(
    (region: { x: number; y: number; w: number; h: number }) => {
      setRegionSelection(region);
      if (!pixels || !dimensions) return;

      clearPendingRegionHistogram();
      regionHistogramDebounceRef.current = setTimeout(() => {
        getRegionHistogram(pixels, dimensions.width, region, 256);
        regionHistogramDebounceRef.current = null;
      }, 80);
    },
    [pixels, dimensions, setRegionSelection, clearPendingRegionHistogram, getRegionHistogram],
  );

  const handleRegionClear = useCallback(() => {
    clearPendingRegionHistogram();
    setRegionSelection(null);
    clearRegionHistogram();
    setIsRegionSelectActive(false);
  }, [clearPendingRegionHistogram, setRegionSelection, clearRegionHistogram]);

  useEffect(() => () => clearPendingRegionHistogram(), [clearPendingRegionHistogram]);
  useEffect(() => {
    clearPendingRegionHistogram();
  }, [pixels, dimensions?.width, clearPendingRegionHistogram]);

  // --- Frame change handler ---
  const handleFrameChange = useCallback(
    async (frame: number) => {
      setCurrentFrame(frame);
      await loadFrame(frame, currentHDU);
    },
    [setCurrentFrame, loadFrame, currentHDU],
  );

  const handleHDUChange = useCallback(
    async (hdu: number) => {
      setCurrentHDU(hdu);
      setCurrentFrame(0);
      await loadFrame(0, hdu);
    },
    [setCurrentHDU, setCurrentFrame, loadFrame],
  );

  // Load file on mount, cleanup on unmount
  useEffect(() => {
    if (file) {
      initFromSettings();
      setCurrentHDU(0);
      setCurrentFrame(0);
      if (file.viewerPreset) {
        applyViewerPreset(file.viewerPreset);
      }
      loadFromPath(file.filepath, file.filename, file.fileSize);
      updateFile(file.id, { lastViewed: Date.now() });
    }
    return () => {
      resetFits();
      resetImageProcessing();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file?.id]);

  // Auto-apply STF (screen transfer function) when an image first opens, so it
  // looks good without a manual "Auto" tap (PixInsight-style). Skipped for files
  // with a saved viewer preset, and applied at most once per file open.
  const autoStretchedFileIdRef = useRef<string | null>(null);
  // Set while auto-STF has just updated the tone params in this commit; the
  // image-processing effect (declared below, runs later in the same commit)
  // consumes it to skip one render with the stale pre-stretch parameters.
  const autoStretchPendingRef = useRef(false);
  useEffect(() => {
    if (!autoStretchOnOpen) return;
    if (!file?.id || file.viewerPreset) return;
    if (!analysisPixels) return;
    if (autoStretchedFileIdRef.current === file.id) return;
    autoStretchedFileIdRef.current = file.id;
    autoStretchPendingRef.current = true;
    handleAutoStretch();
  }, [autoStretchOnOpen, file?.id, file?.viewerPreset, analysisPixels, handleAutoStretch]);

  // Disclose the approximate nature of a stream-downsampled large image (once per file).
  const downsampleNoticeFileIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isDownsampledStream || !file?.id) return;
    if (downsampleNoticeFileIdRef.current === file.id) return;
    downsampleNoticeFileIdRef.current = file.id;
    toast.show({ variant: "default", label: t("viewer.downsampledPreview") });
  }, [isDownsampledStream, file?.id, toast, t]);

  // Dev-only: verify the GPU shader output matches the CPU fitsToRGBA path on this
  // device (proves RGBA_F16 + RuntimeEffect render correctly). No-op in production.
  const handleGpuParityReport = useCallback(
    (report: GpuParityReport) => {
      if (report.reason) return;
      toast.show({
        variant: report.ok ? "success" : "danger",
        label: `GPU parity ${report.ok ? "PASS" : "FAIL"} · Δmax=${report.maxDelta} μ=${report.meanDelta.toFixed(2)}`,
      });
    },
    [toast],
  );
  useGpuParitySelfCheck({
    enabled: gpuActive && gpuRenderMode === "luminance",
    fileId: file?.id,
    pixels: analysisPixels,
    width: dimensions?.width ?? 0,
    height: dimensions?.height ?? 0,
    stretch,
    stretchParams,
    colormap,
    blackPoint,
    whitePoint,
    gamma,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
    profile: viewerPipelineProfile ?? activeViewerRecipe?.profile,
    onReport: handleGpuParityReport,
  });

  useImageCacheWarmup({
    enabled: viewerPreloadNeighbors,
    currentFile: file,
    allFiles,
    radius: viewerPreloadRadius,
    frameClassificationConfig,
    startWhen: !isFitsLoading && !!metadata,
  });

  // Set total frames from dimensions
  useEffect(() => {
    const isRgbCube =
      metadata?.sourceType === "fits" &&
      !!rgbChannels &&
      !!dimensions?.isDataCube &&
      dimensions.depth === 3;

    if (renderMode === "true-color" && isRgbCube) {
      setTotalFrames(1);
      setCurrentFrame(0);
      return;
    }

    if (dimensions?.isDataCube && dimensions.depth > 1) {
      setTotalFrames(dimensions.depth);
    } else {
      setTotalFrames(1);
    }
  }, [dimensions, metadata?.sourceType, rgbChannels, renderMode, setCurrentFrame, setTotalFrames]);

  // Process image: use progressive preview for initial/new pixel data, chunked for param changes
  useEffect(() => {
    if (!dimensions) return;
    if (!pixels && !rgbChannels) return;

    // Auto-STF just changed the tone params in this commit: rendering now
    // would use the stale pre-stretch values and be immediately redone. Skip
    // this pass (without recording the pixels) so the next commit renders
    // once with the fresh parameters.
    if (autoStretchPendingRef.current) {
      autoStretchPendingRef.current = false;
      return;
    }

    const sourceType = (metadata?.sourceType ?? file?.sourceType) as "fits" | "raster" | undefined;

    const prev = prevPixelsRef.current;
    const isNewRenderData =
      !prev ||
      prev.pixels !== pixels ||
      prev.rgbChannels !== rgbChannels ||
      prev.renderMode !== renderMode;
    prevPixelsRef.current = { pixels, rgbChannels, renderMode };

    const pipelineOptions =
      renderMode === "true-color"
        ? undefined
        : {
            profile: viewerPipelineProfile,
            recipe: activeViewerRecipe,
          };

    if (gpuActive) {
      // The GPU shader path drives the main canvas in real time; the JS render
      // only feeds the minimap/thumbnail with a small buffer. No debounce needed
      // for new data; param changes keep the debounce to avoid minimap churn.
      const previewParams = {
        renderMode,
        sourceType: sourceType ?? null,
        pixels: pixels ?? null,
        rgbChannels: rgbChannels ?? null,
        width: dimensions.width,
        height: dimensions.height,
        stretch,
        colormap,
        blackPoint,
        whitePoint,
        gamma,
        outputBlack,
        outputWhite,
        brightness,
        contrast,
        mtfMidtone,
        curvePreset,
        stretchParams,
      };
      if (isNewRenderData) {
        processImagePreviewOnlySource(previewParams);
        return;
      }
      const timer = setTimeout(() => {
        processImagePreviewOnlySource(previewParams);
      }, settingsDebounce);
      return () => clearTimeout(timer);
    }

    if (isNewRenderData) {
      if (useHighQualityPreview) {
        processImageSource({
          renderMode,
          sourceType: sourceType ?? null,
          pixels: pixels ?? null,
          rgbChannels: rgbChannels ?? null,
          width: dimensions.width,
          height: dimensions.height,
          stretch,
          colormap,
          blackPoint,
          whitePoint,
          gamma,
          outputBlack,
          outputWhite,
          brightness,
          contrast,
          mtfMidtone,
          curvePreset,
          stretchParams,
          pipelineOptions,
        });
      } else {
        processImagePreviewSource({
          renderMode,
          sourceType: sourceType ?? null,
          pixels: pixels ?? null,
          rgbChannels: rgbChannels ?? null,
          width: dimensions.width,
          height: dimensions.height,
          stretch,
          colormap,
          blackPoint,
          whitePoint,
          gamma,
          outputBlack,
          outputWhite,
          brightness,
          contrast,
          mtfMidtone,
          curvePreset,
          stretchParams,
          pipelineOptions,
        });
      }
      return;
    }

    const timer = setTimeout(() => {
      processImageSource({
        renderMode,
        sourceType: sourceType ?? null,
        pixels: pixels ?? null,
        rgbChannels: rgbChannels ?? null,
        width: dimensions.width,
        height: dimensions.height,
        stretch,
        colormap,
        blackPoint,
        whitePoint,
        gamma,
        outputBlack,
        outputWhite,
        brightness,
        contrast,
        mtfMidtone,
        curvePreset,
        stretchParams,
        pipelineOptions,
      });
    }, settingsDebounce);

    return () => clearTimeout(timer);
  }, [
    pixels,
    rgbChannels,
    dimensions,
    file?.sourceType,
    metadata?.sourceType,
    renderMode,
    stretch,
    renderMode === "true-color" ? "__ignored__" : colormap,
    blackPoint,
    whitePoint,
    gamma,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
    stretchParams,
    useHighQualityPreview,
    renderMode === "true-color" ? null : viewerPipelineProfile,
    renderMode === "true-color" ? null : activeViewerRecipe,
    gpuActive,
    processImageSource,
    processImagePreviewSource,
    processImagePreviewOnlySource,
    settingsDebounce,
  ]);

  // Histogram and stats only on pixel/dimension change (deferred after interactions)
  useEffect(() => {
    if (analysisPixels) {
      getStatsAndHistogram(analysisPixels, 256, rgbChannels);
    }
  }, [analysisPixels, rgbChannels, getStatsAndHistogram]);

  // Auto-generate thumbnail on first view if missing.
  // Use the buffer's actual dimensions — under the GPU path the JS buffer is a
  // downsampled preview that no longer matches the source dimensions.
  useEffect(() => {
    if (!file || file.thumbnailUri || !rgbaData || !dimensions) return;
    const bufferWidth = displayWidth || dimensions.width;
    const bufferHeight = displayHeight || dimensions.height;
    if (rgbaData.length !== bufferWidth * bufferHeight * 4) return;
    let cancelled = false;
    void generateThumbnailAsync(file.id, rgbaData, bufferWidth, bufferHeight).then((thumbUri) => {
      if (!cancelled && thumbUri) {
        updateFile(file.id, { thumbnailUri: thumbUri });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [file, rgbaData, dimensions, displayWidth, displayHeight, generateThumbnailAsync, updateFile]);

  const pixelValue =
    analysisPixels && dimensions && cursorX >= 0 && cursorY >= 0
      ? (analysisPixels[cursorY * dimensions.width + cursorX] ?? null)
      : null;

  // Unified WCS calibration: Astrometry.net > imported WCS > FITS header WCS
  const calibration =
    latestSolvedJob?.result?.calibration ?? importedCalibration ?? file?.wcsCalibration ?? null;

  // Compute RA/Dec from WCS calibration for PixelInspector
  const pixelWcs = useMemo(() => {
    if (!calibration || !dimensions || cursorX < 0 || cursorY < 0) return null;
    const radec = pixelToRaDec(cursorX, cursorY, calibration);
    if (!radec) return null;
    return {
      ra: formatRaFromDeg(radec.ra),
      dec: formatDecFromDeg(radec.dec),
    };
  }, [calibration, dimensions, cursorX, cursorY]);

  const hudVisible = showHud && (isFullscreen || !showControls);
  const overlayTop = useMemo(
    () => (isFullscreen ? Math.max(insets.top + 8, 12) : 8),
    [insets.top, isFullscreen],
  );
  const overlayLeft = useMemo(
    () => (isLandscape ? 8 : Math.max(insets.left + 8, 8)),
    [insets.left, isLandscape],
  );
  const overlayRight = useMemo(
    () => (isLandscape ? 8 : Math.max(insets.right + 8, 8)),
    [insets.right, isLandscape],
  );

  const stretchLabel = useMemo(() => getStretchLabel(t, stretch), [t, stretch]);
  const colormapLabel = useMemo(() => getColormapLabel(t, colormap), [t, colormap]);
  const hduLabel = useMemo(() => `${t("viewer.hdu")} ${currentHDU + 1}`, [t, currentHDU]);
  const frameLabel = useMemo(
    () =>
      typeof totalFrames === "number" && totalFrames > 1 && typeof currentFrame === "number"
        ? `${t("viewer.frame")} ${currentFrame + 1}/${totalFrames}`
        : null,
    [t, currentFrame, totalFrames],
  );
  const wcsStatusLabel = useMemo(() => {
    if (latestSolvedJob?.result?.calibration) return t("viewer.wcsAstrometry");
    if (importedCalibration) return t("viewer.wcsImported");
    if (file?.wcsCalibration) return t("viewer.wcsHeader");
    return t("viewer.wcsNone");
  }, [file?.wcsCalibration, importedCalibration, latestSolvedJob?.result?.calibration, t]);

  const handleToggleAnnotations = useCallback(() => setShowAnnotations((prev) => !prev), []);

  const handleToggleAnnotationType = useCallback((type: AstrometryAnnotationType) => {
    setAnnotationLayerVisibility((prev) => ({ ...prev, [type]: !prev[type] }));
  }, []);

  const controlPanelProps = useMemo(
    () => ({
      file: file as FitsMetadata,
      histogram,
      rgbHistogram,
      regionHistogram,
      stats,
      regionStats,
      imageDimensions: dimensions
        ? {
            width: dimensions.width,
            height: dimensions.height,
            depth: dimensions.depth,
            isDataCube: dimensions.isDataCube,
          }
        : undefined,
      regionSelection,
      histogramDiagnostics,
      histogramInputRange,
      blackPoint,
      whitePoint,
      midtone,
      outputBlack,
      outputWhite,
      histogramHeight: settingsHistogramHeight,
      defaultHistogramMode,
      onBlackPointChange: handleBlackPointChange,
      onWhitePointChange: handleWhitePointChange,
      onMidtoneChange: handleMidtoneChange,
      onOutputBlackChange: handleOutputBlackChange,
      onOutputWhiteChange: handleOutputWhiteChange,
      onAutoStretch: handleAutoStretch,
      onResetLevels: resetLevels,
      onToggleRegionSelect: handleToggleRegionSelect,
      isRegionSelectActive,
      renderMode,
      showRenderModeToggle,
      onRenderModeChange: handleRenderModeChange,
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
      isDataCube: dimensions?.isDataCube ?? false,
      onStretchChange: setStretch,
      onStretchParamsChange: setStretchParams,
      onColormapChange: setColormap,
      onBrightnessChange: setBrightness,
      onContrastChange: setContrast,
      onMtfMidtoneChange: setMtfMidtone,
      onCurvePresetChange: setCurvePreset,
      onToggleGrid: toggleGrid,
      onToggleCrosshair: toggleCrosshair,
      onTogglePixelInfo: togglePixelInfo,
      onToggleMinimap: toggleMinimap,
      onHDUChange: handleHDUChange,
      onFrameChange: handleFrameChange,
      onResetView: handleResetView,
      onSavePreset: handleSaveViewerPreset,
      onResetToSaved: handleResetToSaved,
      onApplyQuickPreset: handleApplyQuickPreset,
      calibration,
      showAstrometryResult,
      latestSolvedJob,
      showAnnotations,
      onToggleAnnotations: handleToggleAnnotations,
      annotationLayerVisibility,
      onToggleAnnotationType: handleToggleAnnotationType,
      showCoordinateGrid,
      onToggleCoordinateGrid: () => setShowCoordinateGrid((prev) => !prev),
      showConstellations,
      onToggleConstellations: () => setShowConstellations((prev) => !prev),
      onExportWCS: handleViewerExportWCS,
      onNavigateToAstrometryResult: navigateToAstrometryResult,
      showControls,
    }),
    [
      file,
      histogram,
      rgbHistogram,
      regionHistogram,
      stats,
      regionStats,
      dimensions,
      regionSelection,
      histogramDiagnostics,
      histogramInputRange,
      blackPoint,
      whitePoint,
      midtone,
      outputBlack,
      outputWhite,
      settingsHistogramHeight,
      defaultHistogramMode,
      handleBlackPointChange,
      handleWhitePointChange,
      handleMidtoneChange,
      handleOutputBlackChange,
      handleOutputWhiteChange,
      handleAutoStretch,
      resetLevels,
      handleToggleRegionSelect,
      isRegionSelectActive,
      renderMode,
      showRenderModeToggle,
      handleRenderModeChange,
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
      setStretch,
      setStretchParams,
      setColormap,
      setBrightness,
      setContrast,
      setMtfMidtone,
      setCurvePreset,
      toggleGrid,
      toggleCrosshair,
      togglePixelInfo,
      toggleMinimap,
      handleHDUChange,
      handleFrameChange,
      handleResetView,
      handleSaveViewerPreset,
      handleResetToSaved,
      handleApplyQuickPreset,
      calibration,
      showAstrometryResult,
      latestSolvedJob,
      showAnnotations,
      handleToggleAnnotations,
      annotationLayerVisibility,
      handleToggleAnnotationType,
      showCoordinateGrid,
      showConstellations,
      handleViewerExportWCS,
      navigateToAstrometryResult,
      showControls,
    ],
  );

  if (!file) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Ionicons name="alert-circle-outline" size={48} className="text-muted" />
        <Text className="mt-4 text-sm text-muted">{t("common.noData")}</Text>
        <Button variant="outline" className="mt-4" onPress={() => router.back()}>
          <Button.Label>{t("common.goHome")}</Button.Label>
        </Button>
      </View>
    );
  }

  if (isVideo) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Ionicons name="videocam-outline" size={48} className="text-muted" />
        <Text className="mt-4 text-center text-sm text-muted">This file is a video.</Text>
        <Button variant="primary" className="mt-4" onPress={() => router.replace(`/video/${id}`)}>
          <Button.Label>Open Video Player</Button.Label>
        </Button>
      </View>
    );
  }

  const canvasArea = (
    <View className="flex-1 bg-black">
      {fitsError || processingError ? (
        <View className="flex-1 items-center justify-center px-6">
          <HAlert status="danger">
            <HAlert.Indicator />
            <HAlert.Content>
              <HAlert.Title>{t("common.error")}</HAlert.Title>
              <HAlert.Description>{fitsError || processingError}</HAlert.Description>
            </HAlert.Content>
          </HAlert>
        </View>
      ) : rgbaData && dimensions ? (
        <ViewerErrorBoundary onReset={handleResetView}>
          <Animated.View entering={FadeIn.duration(250)} className="flex-1">
            <FitsCanvas
              ref={canvasRef}
              rgbaData={rgbaData}
              width={renderWidth || dimensions.width}
              height={renderHeight || dimensions.height}
              sourceWidth={dimensions.width}
              sourceHeight={dimensions.height}
              gpuDataImage={gpuActive ? gpuSource?.dataImage : null}
              gpuLutImage={gpuActive ? gpuLutImage : null}
              gpuMode={gpuActive ? gpuRenderMode : null}
              showGrid={showGrid}
              showCrosshair={showCrosshair}
              cursorX={cursorX}
              cursorY={cursorY}
              onPixelTap={handlePixelTap}
              onTransformChange={handleTransformChange}
              gridColor={settingsGridColor}
              gridOpacity={settingsGridOpacity}
              crosshairColor={settingsCrosshairColor}
              crosshairOpacity={settingsCrosshairOpacity}
              minScale={settingsMinScale}
              maxScale={settingsMaxScale}
              doubleTapScale={settingsDoubleTapScale}
              gestureConfig={canvasGestureConfig}
              onSwipeLeft={handleSwipeToNext}
              onSwipeRight={handleSwipeToPrev}
              onLongPress={toggleFullscreen}
              interactionEnabled={!isRegionSelectActive}
              wheelZoomEnabled
            />

            <ViewerHUD
              visible={hudVisible}
              top={overlayTop}
              left={overlayLeft}
              zoomPercent={Math.round(canvasTransform.scale * 100)}
              stretchLabel={stretchLabel}
              colormapLabel={colormapLabel}
              hduLabel={hduLabel}
              frameLabel={frameLabel}
              wcsStatusLabel={wcsStatusLabel}
              showGrid={showGrid}
              showCrosshair={showCrosshair}
              showPixelInfo={showPixelInfo}
              showMinimap={showMinimap}
              onToggleGrid={toggleGrid}
              onToggleCrosshair={toggleCrosshair}
              onTogglePixelInfo={togglePixelInfo}
              onToggleMinimap={toggleMinimap}
              onToggleHud={toggleHud}
            />

            {/* Pixel Inspector */}
            <PixelInspector
              x={cursorX}
              y={cursorY}
              value={pixelValue}
              visible={showPixelInfo}
              decimalPlaces={pixelInfoDecimalPlaces}
              ra={pixelWcs?.ra}
              dec={pixelWcs?.dec}
            />

            {/* Minimap */}
            <Minimap
              rgbaData={rgbaData}
              imgWidth={displayWidth || dimensions.width}
              imgHeight={displayHeight || dimensions.height}
              visible={showMinimap}
              viewportScale={canvasTransform.scale}
              viewportTranslateX={canvasTransform.translateX}
              viewportTranslateY={canvasTransform.translateY}
              canvasWidth={canvasTransform.canvasWidth}
              canvasHeight={canvasTransform.canvasHeight}
              onNavigate={handleMinimapNavigate}
            />

            {/* Astrometry Annotation Overlay */}
            {latestSolvedJob?.result && showAnnotations && dimensions && (
              <View className="absolute inset-0" pointerEvents="none">
                <AstrometryAnnotationOverlay
                  annotations={latestSolvedJob.result.annotations}
                  renderWidth={renderWidth || dimensions.width}
                  renderHeight={renderHeight || dimensions.height}
                  sourceWidth={dimensions.width}
                  sourceHeight={dimensions.height}
                  transform={canvasTransform}
                  visible={showAnnotations}
                  visibleTypes={visibleAnnotationTypes}
                />
              </View>
            )}

            {/* Coordinate Grid Overlay */}
            {calibration && showCoordinateGrid && dimensions && (
              <View className="absolute inset-0" pointerEvents="none">
                <CoordinateGridOverlay
                  calibration={calibration}
                  renderWidth={renderWidth || dimensions.width}
                  renderHeight={renderHeight || dimensions.height}
                  sourceWidth={dimensions.width}
                  sourceHeight={dimensions.height}
                  transform={canvasTransform}
                  visible={showCoordinateGrid}
                />
              </View>
            )}

            {/* Constellation Lines Overlay */}
            {calibration && showConstellations && dimensions && (
              <View className="absolute inset-0" pointerEvents="none">
                <ConstellationOverlay
                  calibration={calibration}
                  renderWidth={renderWidth || dimensions.width}
                  renderHeight={renderHeight || dimensions.height}
                  sourceWidth={dimensions.width}
                  sourceHeight={dimensions.height}
                  transform={canvasTransform}
                  visible={showConstellations}
                />
              </View>
            )}

            {/* Measurement Overlay */}
            {dimensions && (
              <MeasurementOverlay
                measurements={measurement.measurements}
                pendingPoint={measurement.pendingPoint}
                renderWidth={renderWidth || dimensions.width}
                renderHeight={renderHeight || dimensions.height}
                sourceWidth={dimensions.width}
                sourceHeight={dimensions.height}
                transform={canvasTransform}
                visible={measurement.isActive || measurement.measurements.length > 0}
              />
            )}

            {/* Measurement Panel */}
            {(measurement.isActive || measurement.measurements.length > 0) && (
              <MeasurementPanel
                measurements={measurement.measurements}
                isActive={measurement.isActive}
                onToggle={measurement.toggle}
                onRemoveLast={measurement.removeLast}
                onClear={measurement.clear}
              />
            )}

            {/* Region selection overlay */}
            {isRegionSelectActive && dimensions && (
              <RegionSelectOverlay
                renderWidth={renderWidth || dimensions.width}
                renderHeight={renderHeight || dimensions.height}
                sourceWidth={dimensions.width}
                sourceHeight={dimensions.height}
                containerWidth={canvasTransform.canvasWidth || 300}
                containerHeight={canvasTransform.canvasHeight || 300}
                transform={canvasTransform}
                onRegionChange={handleRegionChange}
                onClear={handleRegionClear}
              />
            )}

            {/* Stats overlay */}
            {stats && !hudVisible && (
              <StatsOverlay
                top={overlayTop}
                left={overlayLeft}
                width={dimensions.width}
                height={dimensions.height}
                isDataCube={dimensions.isDataCube}
                depth={dimensions.depth}
                min={stats.min}
                max={stats.max}
                mean={stats.mean}
                median={stats.median}
                stddev={stats.stddev}
                bitpix={metadata?.bitpix ?? file.bitpix}
                currentHDU={currentHDU}
                currentFrame={currentFrame}
                totalFrames={totalFrames}
              />
            )}

            {/* Astrometry status badge */}
            {activeAstrometryJob && (
              <AstrometryBadge
                status={activeAstrometryJob.status}
                progress={activeAstrometryJob.progress}
              />
            )}

            {/* Zoom controls */}
            <ZoomControls
              scale={canvasTransform.scale}
              translateX={canvasTransform.translateX}
              translateY={canvasTransform.translateY}
              canvasWidth={canvasTransform.canvasWidth}
              canvasHeight={canvasTransform.canvasHeight}
              imageWidth={renderWidth || dimensions.width}
              imageHeight={renderHeight || dimensions.height}
              bottomOffset={zoomControlsBottomOffset}
              onSetTransform={handleSetTransform}
            />

            {/* Compass Indicator */}
            {calibration && showAnnotations && (
              <View className="absolute" style={{ top: overlayTop, right: overlayRight }}>
                <CompassIndicator calibration={calibration} />
              </View>
            )}

            {/* Annotation Detail Sheet */}
            {selectedAnnotation && calibration && (
              <AnnotationDetailSheet
                annotation={selectedAnnotation}
                calibration={calibration}
                onClose={() => setSelectedAnnotation(null)}
              />
            )}

            {/* Exit fullscreen button */}
            {isFullscreen && (
              <View
                className="absolute"
                style={{
                  top: Math.max(insets.top + 8, 12),
                  right: Math.max(insets.right + 8, 12),
                }}
              >
                <Button
                  size="sm"
                  variant="ghost"
                  isIconOnly
                  onPress={toggleFullscreen}
                  className="h-8 w-8 bg-black/50 rounded-full"
                >
                  <Ionicons name="contract-outline" size={16} color="#fff" />
                </Button>
              </View>
            )}
          </Animated.View>
        </ViewerErrorBoundary>
      ) : (
        <View className="flex-1 items-center justify-center px-6">
          <Animated.View entering={FadeIn.duration(300)} className="w-full max-w-sm items-center">
            {/* Image skeleton — animation accelerates as phase progresses */}
            <Animated.View
              entering={FadeInDown.delay(100).duration(400)}
              className="relative w-full"
            >
              <Skeleton
                className="aspect-[4/3] w-full rounded-2xl"
                variant={loadingPhase >= 2 ? "pulse" : "shimmer"}
                animation={
                  loadingPhase >= 2
                    ? { pulse: { duration: 800, minOpacity: 0.4, maxOpacity: 0.9 } }
                    : {
                        shimmer: {
                          duration: loadingPhase === 0 ? 2200 : 1400,
                          speed: loadingPhase === 0 ? 0.7 : 1.2,
                          highlightColor: "#22c55e14",
                        },
                      }
                }
              />
              {/* Centered icon on skeleton */}
              <View className="absolute inset-0 items-center justify-center">
                <View style={{ opacity: 0.25 }}>
                  <Ionicons
                    name={
                      loadingPhase === 0
                        ? "cloud-download-outline"
                        : loadingPhase === 1
                          ? "code-slash-outline"
                          : "color-palette-outline"
                    }
                    size={32}
                    className="text-muted"
                  />
                </View>
              </View>
            </Animated.View>

            {/* Spinner + phase status card */}
            <Animated.View
              entering={FadeInUp.delay(300).duration(400)}
              className="mt-5 items-center"
            >
              <Surface variant="secondary" className="items-center rounded-2xl px-6 py-4">
                <Spinner size="md" color="success">
                  <Spinner.Indicator
                    animation={{ rotation: { speed: 0.5 + loadingPhase * 0.4 } }}
                  />
                </Spinner>
                <Animated.Text
                  key={loadingPhase}
                  entering={FadeIn.duration(200)}
                  exiting={FadeOut.duration(150)}
                  className="mt-2 text-xs font-medium text-muted"
                >
                  {loadingPhase === 0
                    ? t("viewer.loadingPhaseRead")
                    : loadingPhase === 1
                      ? t("viewer.loadingPhaseParse")
                      : t("viewer.loadingPhaseRender")}
                </Animated.Text>
                {loadingPercent != null && (
                  <View className="mt-3 w-40">
                    <AnimatedProgressBar
                      progress={loadingPercent}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-muted/20"
                    />
                    <Text className="mt-1 text-center text-[10px] text-muted">
                      {loadingPercent}%
                    </Text>
                  </View>
                )}
              </Surface>
            </Animated.View>

            {/* Step indicator dots */}
            <Animated.View
              entering={FadeInUp.delay(500).duration(400)}
              className="mt-4 flex-row items-center gap-2"
            >
              {[0, 1, 2].map((step) => {
                const isActive = loadingPhase >= step;
                const isCurrent = loadingPhase === step;
                return (
                  <Animated.View
                    key={step}
                    className={isActive ? "bg-success" : "bg-muted/25"}
                    style={{
                      width: isCurrent ? 16 : 6,
                      height: 6,
                      borderRadius: 3,
                      opacity: isCurrent ? 1 : isActive ? 0.5 : 0.3,
                    }}
                  />
                );
              })}
            </Animated.View>
          </Animated.View>
        </View>
      )}
    </View>
  );

  const sidePanel = (
    <ScrollView
      className="bg-background border-l border-separator"
      style={{ width: sidePanelWidth }}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
    >
      <ViewerControlPanel {...controlPanelProps} />
    </ScrollView>
  );

  return (
    <View
      testID="e2e-screen-viewer__param_id"
      className="flex-1 bg-background"
      style={isLandscape ? { paddingLeft: insets.left, paddingRight: insets.right } : undefined}
    >
      <LoadingOverlay
        visible={isExporting}
        message={
          isExporting && exportPhase !== "idle"
            ? t(
                `viewer.exportPhase${exportPhase.charAt(0).toUpperCase() + exportPhase.slice(1)}` as Parameters<
                  typeof t
                >[0],
              )
            : t("common.loading")
        }
      />

      {/* Top Bar - hidden in fullscreen */}
      {!isFullscreen && (
        <ViewerToolbar
          filename={file.filename}
          isLandscape={isLandscape}
          isFavorite={file.isFavorite}
          prevId={prevId}
          nextId={nextId}
          showControls={showControls}
          showHud={showHud}
          hasAstrometryResult={!!latestSolvedJob}
          isAstrometryActive={!!activeAstrometryJob}
          onToggleFullscreen={toggleFullscreen}
          onBack={() => router.back()}
          onPrev={() => prevId && navigateTo(prevId)}
          onNext={() => nextId && navigateTo(nextId)}
          onToggleFavorite={() => file && toggleFavorite(file.id)}
          onOpenHeader={() => router.push(`/header/${id}`)}
          onOpenEditor={() => router.push(`/editor/${id}`)}
          canCompare={canCompare}
          onCompare={() => {
            if (compareIds.length < 2) return;
            router.push(`/compare?ids=${compareIds.join(",")}`);
          }}
          onExport={() => setShowExport(true)}
          onAstrometry={
            latestSolvedJob
              ? () => setShowAstrometryResult(!showAstrometryResult)
              : activeAstrometryJob
                ? () => router.push("/astrometry")
                : handleSolveThis
          }
          onToggleControls={() => setShowControls(!showControls)}
          onToggleHud={toggleHud}
          onImportWCS={handleImportWCS}
        />
      )}

      {useLandscapeSplitLayout ? (
        <View className="flex-1 flex-row">
          {canvasArea}
          {showControls && !isFullscreen && sidePanel}
        </View>
      ) : (
        <>
          {canvasArea}
          {!isFullscreen && (
            <ViewerBottomSheet
              visible={showControls}
              onVisibleChange={setShowControls}
              {...controlPanelProps}
            />
          )}
        </>
      )}

      {/* Export Dialog */}
      <ExportDialog
        visible={showExport}
        filename={file.filename}
        format={exportFormat}
        width={dimensions?.width}
        height={dimensions?.height}
        onFormatChange={setExportFormat}
        onExport={handleExport}
        onShare={handleShare}
        onSaveToDevice={handleSaveToDevice}
        onCopyToClipboard={handleCopyToClipboard}
        fitsScientificAvailable={fitsScientificAvailable}
        onPrint={handlePrint}
        onPrintToPdf={handlePrintToPdf}
        onClose={() => setShowExport(false)}
      />
    </View>
  );
}
