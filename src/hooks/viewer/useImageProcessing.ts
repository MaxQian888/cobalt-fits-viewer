/**
 * 图像处理 Hook
 * 支持双阶段处理（scientific + color）与 legacy/standard profile。
 */

import { useState, useCallback, useRef } from "react";
import { InteractionManager } from "../../lib/utils/interactionManager";
import {
  fitsToRGBA,
  fitsToRGBAChunked,
  downsamplePixels,
  getExtent,
} from "../../lib/converter/formatConverter";
import {
  calculateStats,
  calculateHistogram,
  calculateRegionStats,
  calculateRegionHistogram,
  calculateChannelHistograms,
} from "../../lib/utils/pixelMath";
import type {
  ColormapType,
  ProcessingAlgorithmProfile,
  ProcessingPipelineSnapshot,
  StretchParams,
  StretchType,
  ViewerCurvePreset,
  ChannelHistogramData,
} from "../../lib/fits/types";
import { executeProcessingPipeline } from "../../lib/processing/executor";
import { normalizeProcessingPipelineSnapshot } from "../../lib/processing/recipe";
import type {
  ViewerRenderMode,
  ViewerRenderSourceType,
  ViewerRgbChannels,
} from "../../lib/viewer/renderMode";
import {
  downsampleRgbChannels,
  renderTrueColorFromRgbChannels,
  renderTrueColorFromRgbChannelsChunked,
  rgbChannelsToLuminance,
  shouldUseChunkedRgbRender,
} from "../../lib/viewer/rendering";

const PREVIEW_MAX_DIM = 512;
const LARGE_IMAGE_THRESHOLD = 2_000_000;

interface PipelineProcessingOptions {
  profile?: ProcessingAlgorithmProfile;
  recipe?: ProcessingPipelineSnapshot | null;
}

interface UseImageProcessingReturn {
  rgbaData: Uint8ClampedArray | null;
  displayWidth: number;
  displayHeight: number;
  stats: ReturnType<typeof calculateStats> | null;
  regionStats: ReturnType<typeof calculateStats> | null;
  histogram: ReturnType<typeof calculateHistogram> | null;
  rgbHistogram: ChannelHistogramData | null;
  regionHistogram: ReturnType<typeof calculateHistogram> | null;
  isProcessing: boolean;
  processingError: string | null;
  processImage: (
    pixels: Float32Array,
    width: number,
    height: number,
    stretch: StretchType,
    colormap: ColormapType,
    blackPoint?: number,
    whitePoint?: number,
    gamma?: number,
    outputBlack?: number,
    outputWhite?: number,
    brightness?: number,
    contrast?: number,
    mtfMidtone?: number,
    curvePreset?: ViewerCurvePreset,
    stretchParams?: StretchParams,
    pipelineOptions?: PipelineProcessingOptions,
  ) => void;
  processImagePreview: (
    pixels: Float32Array,
    width: number,
    height: number,
    stretch: StretchType,
    colormap: ColormapType,
    blackPoint?: number,
    whitePoint?: number,
    gamma?: number,
    outputBlack?: number,
    outputWhite?: number,
    brightness?: number,
    contrast?: number,
    mtfMidtone?: number,
    curvePreset?: ViewerCurvePreset,
    stretchParams?: StretchParams,
    pipelineOptions?: PipelineProcessingOptions,
  ) => void;
  processImageSource: (params: {
    renderMode: ViewerRenderMode;
    sourceType?: ViewerRenderSourceType | null;
    pixels: Float32Array | null;
    rgbChannels?: ViewerRgbChannels | null;
    width: number;
    height: number;
    stretch: StretchType;
    colormap: ColormapType;
    blackPoint?: number;
    whitePoint?: number;
    gamma?: number;
    outputBlack?: number;
    outputWhite?: number;
    brightness?: number;
    contrast?: number;
    mtfMidtone?: number;
    curvePreset?: ViewerCurvePreset;
    stretchParams?: StretchParams;
    pipelineOptions?: PipelineProcessingOptions;
  }) => void;
  processImagePreviewSource: (params: {
    renderMode: ViewerRenderMode;
    sourceType?: ViewerRenderSourceType | null;
    pixels: Float32Array | null;
    rgbChannels?: ViewerRgbChannels | null;
    width: number;
    height: number;
    stretch: StretchType;
    colormap: ColormapType;
    blackPoint?: number;
    whitePoint?: number;
    gamma?: number;
    outputBlack?: number;
    outputWhite?: number;
    brightness?: number;
    contrast?: number;
    mtfMidtone?: number;
    curvePreset?: ViewerCurvePreset;
    stretchParams?: StretchParams;
    pipelineOptions?: PipelineProcessingOptions;
  }) => void;
  /**
   * 仅渲染 ≤512px 的小尺寸 RGBA（无全分辨率后续渲染）。
   * GPU shader 路径驱动主画布时使用 —— 小 buffer 只喂 Minimap 与缩略图。
   */
  processImagePreviewOnlySource: (params: {
    renderMode: ViewerRenderMode;
    sourceType?: ViewerRenderSourceType | null;
    pixels: Float32Array | null;
    rgbChannels?: ViewerRgbChannels | null;
    width: number;
    height: number;
    stretch: StretchType;
    colormap: ColormapType;
    blackPoint?: number;
    whitePoint?: number;
    gamma?: number;
    outputBlack?: number;
    outputWhite?: number;
    brightness?: number;
    contrast?: number;
    mtfMidtone?: number;
    curvePreset?: ViewerCurvePreset;
    stretchParams?: StretchParams;
  }) => void;
  getHistogram: (pixels: Float32Array, bins?: number) => void;
  getStats: (pixels: Float32Array) => void;
  getStatsAndHistogram: (
    pixels: Float32Array,
    bins?: number,
    rgbChannels?: { r: Float32Array; g: Float32Array; b: Float32Array } | null,
  ) => void;
  getRegionHistogram: (
    pixels: Float32Array,
    width: number,
    region: { x: number; y: number; w: number; h: number },
    bins?: number,
  ) => void;
  clearRegionHistogram: () => void;
  reset: () => void;
}

function hasRecipeNodes(recipe: ProcessingPipelineSnapshot | null | undefined) {
  return !!recipe && (recipe.scientificNodes.length > 0 || recipe.colorNodes.length > 0);
}

export function useImageProcessing(): UseImageProcessingReturn {
  const [rgbaData, setRgbaData] = useState<Uint8ClampedArray | null>(null);
  const [displayWidth, setDisplayWidth] = useState(0);
  const [displayHeight, setDisplayHeight] = useState(0);
  const [stats, setStats] = useState<ReturnType<typeof calculateStats> | null>(null);
  const [regionStats, setRegionStats] = useState<ReturnType<typeof calculateStats> | null>(null);
  const [histogram, setHistogram] = useState<ReturnType<typeof calculateHistogram> | null>(null);
  const [regionHistogram, setRegionHistogram] = useState<ReturnType<
    typeof calculateHistogram
  > | null>(null);
  const [rgbHistogram, setRgbHistogram] = useState<ChannelHistogramData | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const pendingTask = useRef<ReturnType<typeof InteractionManager.runAfterInteractions> | null>(
    null,
  );
  const abortRef = useRef<AbortController | null>(null);
  const extentCacheRef = useRef<{ pixels: Float32Array; extent: [number, number] } | null>(null);
  const luminanceCacheRef = useRef<{
    channels: ViewerRgbChannels;
    width: number;
    height: number;
    pixels: Float32Array;
  } | null>(null);
  // 预览降采样缓存：滑块每次防抖落定都会重渲染预览，而降采样输入
  // （像素数组身份 + 尺寸）在参数变化间不变 —— 全图 box filter 是 O(n)
  // 主线程开销，必须只做一次。
  const previewPixelsCacheRef = useRef<{
    source: Float32Array;
    width: number;
    height: number;
    maxDim: number;
    result: { pixels: Float32Array; width: number; height: number };
  } | null>(null);
  const previewChannelsCacheRef = useRef<{
    source: ViewerRgbChannels;
    width: number;
    height: number;
    maxDim: number;
    result: { channels: ViewerRgbChannels; width: number; height: number };
  } | null>(null);

  const getPreviewPixels = useCallback(
    (pixels: Float32Array, width: number, height: number, maxDim: number) => {
      const cached = previewPixelsCacheRef.current;
      if (
        cached &&
        cached.source === pixels &&
        cached.width === width &&
        cached.height === height &&
        cached.maxDim === maxDim
      ) {
        return cached.result;
      }
      const result = downsamplePixels(pixels, width, height, maxDim);
      previewPixelsCacheRef.current = { source: pixels, width, height, maxDim, result };
      return result;
    },
    [],
  );

  const getPreviewChannels = useCallback(
    (channels: ViewerRgbChannels, width: number, height: number, maxDim: number) => {
      const cached = previewChannelsCacheRef.current;
      if (
        cached &&
        cached.source === channels &&
        cached.width === width &&
        cached.height === height &&
        cached.maxDim === maxDim
      ) {
        return cached.result;
      }
      const down = downsampleRgbChannels(channels, width, height, maxDim);
      const result = { channels: down.channels, width: down.width, height: down.height };
      previewChannelsCacheRef.current = { source: channels, width, height, maxDim, result };
      return result;
    },
    [],
  );

  const resolveLuminancePixels = useCallback(
    (input: {
      sourceType?: ViewerRenderSourceType | null;
      pixels: Float32Array | null;
      rgbChannels?: ViewerRgbChannels | null;
      width: number;
      height: number;
    }): Float32Array | null => {
      if (input.sourceType !== "fits" || !input.rgbChannels) return input.pixels;
      const cached = luminanceCacheRef.current;
      if (
        cached &&
        cached.channels === input.rgbChannels &&
        cached.width === input.width &&
        cached.height === input.height
      ) {
        return cached.pixels;
      }
      const pixels = rgbChannelsToLuminance(input.rgbChannels, input.width, input.height);
      luminanceCacheRef.current = {
        channels: input.rgbChannels,
        width: input.width,
        height: input.height,
        pixels,
      };
      return pixels;
    },
    [],
  );

  const processImage = useCallback(
    (
      pixels: Float32Array,
      width: number,
      height: number,
      stretch: StretchType,
      colormap: ColormapType,
      blackPoint: number = 0,
      whitePoint: number = 1,
      gamma: number = 1,
      outputBlack: number = 0,
      outputWhite: number = 1,
      brightness: number = 0,
      contrast: number = 1,
      mtfMidtone: number = 0.5,
      curvePreset: ViewerCurvePreset = "linear",
      stretchParams: StretchParams | undefined,
      pipelineOptions?: PipelineProcessingOptions,
    ) => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }

      const normalizedRecipe = normalizeProcessingPipelineSnapshot(
        pipelineOptions?.recipe,
        pipelineOptions?.profile ?? "standard",
      );
      const recipeEnabled = hasRecipeNodes(normalizedRecipe);
      const totalPixels = width * height;

      let cachedExtent: [number, number] | undefined;
      if (extentCacheRef.current && extentCacheRef.current.pixels === pixels) {
        cachedExtent = extentCacheRef.current.extent;
      } else {
        cachedExtent = getExtent(pixels);
        extentCacheRef.current = { pixels, extent: cachedExtent };
      }

      const opts = {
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
        profile: pipelineOptions?.profile ?? normalizedRecipe.profile,
        precomputedExtent: cachedExtent,
      };

      if (recipeEnabled) {
        setIsProcessing(true);
        setProcessingError(null);
        try {
          const result = executeProcessingPipeline({
            input: { pixels, width, height },
            snapshot: normalizedRecipe,
            renderOptions: opts,
            options: { mode: "full" },
          });
          setRgbaData(result.colorOutput.rgbaData);
          setDisplayWidth(result.colorOutput.width);
          setDisplayHeight(result.colorOutput.height);
        } catch (e) {
          setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          setRgbaData(null);
        } finally {
          setIsProcessing(false);
        }
        return;
      }

      if (totalPixels <= LARGE_IMAGE_THRESHOLD) {
        setIsProcessing(true);
        setProcessingError(null);
        try {
          const rgba = fitsToRGBA(pixels, width, height, opts);
          setRgbaData(rgba);
          setDisplayWidth(width);
          setDisplayHeight(height);
        } catch (e) {
          setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          setRgbaData(null);
        } finally {
          setIsProcessing(false);
        }
        return;
      }

      setIsProcessing(true);
      setProcessingError(null);
      const controller = new AbortController();
      abortRef.current = controller;

      fitsToRGBAChunked(pixels, width, height, opts, controller.signal)
        .then((rgba) => {
          if (!controller.signal.aborted) {
            setRgbaData(rgba);
            setDisplayWidth(width);
            setDisplayHeight(height);
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setProcessingError(e instanceof Error ? e.message : "Image processing failed");
            setRgbaData(null);
          }
        })
        .finally(() => {
          setIsProcessing(false);
        });
    },
    [],
  );

  const processImagePreview = useCallback(
    (
      pixels: Float32Array,
      width: number,
      height: number,
      stretch: StretchType,
      colormap: ColormapType,
      blackPoint: number = 0,
      whitePoint: number = 1,
      gamma: number = 1,
      outputBlack: number = 0,
      outputWhite: number = 1,
      brightness: number = 0,
      contrast: number = 1,
      mtfMidtone: number = 0.5,
      curvePreset: ViewerCurvePreset = "linear",
      stretchParams: StretchParams | undefined,
      pipelineOptions?: PipelineProcessingOptions,
    ) => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }

      const normalizedRecipe = normalizeProcessingPipelineSnapshot(
        pipelineOptions?.recipe,
        pipelineOptions?.profile ?? "standard",
      );
      const recipeEnabled = hasRecipeNodes(normalizedRecipe);
      const totalPixels = width * height;

      let cachedExtent: [number, number] | undefined;
      if (extentCacheRef.current && extentCacheRef.current.pixels === pixels) {
        cachedExtent = extentCacheRef.current.extent;
      } else {
        cachedExtent = getExtent(pixels);
        extentCacheRef.current = { pixels, extent: cachedExtent };
      }

      const opts = {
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
        profile: pipelineOptions?.profile ?? normalizedRecipe.profile,
        precomputedExtent: cachedExtent,
      };

      if (recipeEnabled) {
        setIsProcessing(true);
        setProcessingError(null);
        try {
          const previewResult = executeProcessingPipeline({
            input: { pixels, width, height },
            snapshot: normalizedRecipe,
            renderOptions: opts,
            options: { mode: "preview", previewMaxDimension: PREVIEW_MAX_DIM },
          });
          setRgbaData(previewResult.colorOutput.rgbaData);
          setDisplayWidth(previewResult.colorOutput.width);
          setDisplayHeight(previewResult.colorOutput.height);

          // Defer full pipeline to next frame so the preview renders first
          requestAnimationFrame(() => {
            try {
              const fullResult = executeProcessingPipeline({
                input: { pixels, width, height },
                snapshot: normalizedRecipe,
                renderOptions: opts,
                options: { mode: "full" },
              });
              setRgbaData(fullResult.colorOutput.rgbaData);
              setDisplayWidth(fullResult.colorOutput.width);
              setDisplayHeight(fullResult.colorOutput.height);
            } catch (e) {
              setProcessingError(e instanceof Error ? e.message : "Image processing failed");
              setRgbaData(null);
            } finally {
              setIsProcessing(false);
            }
          });
        } catch (e) {
          setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          setRgbaData(null);
          setIsProcessing(false);
        }
        return;
      }

      if (totalPixels <= LARGE_IMAGE_THRESHOLD) {
        setIsProcessing(true);
        setProcessingError(null);
        try {
          const rgba = fitsToRGBA(pixels, width, height, opts);
          setRgbaData(rgba);
          setDisplayWidth(width);
          setDisplayHeight(height);
        } catch (e) {
          setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          setRgbaData(null);
        } finally {
          setIsProcessing(false);
        }
        return;
      }

      setIsProcessing(true);
      setProcessingError(null);

      try {
        const preview = getPreviewPixels(pixels, width, height, PREVIEW_MAX_DIM);
        const previewRgba = fitsToRGBA(preview.pixels, preview.width, preview.height, opts);
        setRgbaData(previewRgba);
        setDisplayWidth(preview.width);
        setDisplayHeight(preview.height);
      } catch {
        // continue
      }

      const controller = new AbortController();
      abortRef.current = controller;

      fitsToRGBAChunked(pixels, width, height, opts, controller.signal)
        .then((rgba) => {
          if (!controller.signal.aborted) {
            setRgbaData(rgba);
            setDisplayWidth(width);
            setDisplayHeight(height);
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          }
        })
        .finally(() => {
          setIsProcessing(false);
        });
    },
    [getPreviewPixels],
  );

  const processImageSource = useCallback(
    (params: {
      renderMode: ViewerRenderMode;
      sourceType?: ViewerRenderSourceType | null;
      pixels: Float32Array | null;
      rgbChannels?: ViewerRgbChannels | null;
      width: number;
      height: number;
      stretch: StretchType;
      colormap: ColormapType;
      blackPoint?: number;
      whitePoint?: number;
      gamma?: number;
      outputBlack?: number;
      outputWhite?: number;
      brightness?: number;
      contrast?: number;
      mtfMidtone?: number;
      curvePreset?: ViewerCurvePreset;
      stretchParams?: StretchParams;
      pipelineOptions?: PipelineProcessingOptions;
    }) => {
      if (params.renderMode !== "true-color") {
        const pixels = resolveLuminancePixels({
          sourceType: params.sourceType,
          pixels: params.pixels,
          rgbChannels: params.rgbChannels,
          width: params.width,
          height: params.height,
        });
        if (!pixels) return;
        processImage(
          pixels,
          params.width,
          params.height,
          params.stretch,
          params.colormap,
          params.blackPoint,
          params.whitePoint,
          params.gamma,
          params.outputBlack,
          params.outputWhite,
          params.brightness,
          params.contrast,
          params.mtfMidtone,
          params.curvePreset,
          params.stretchParams,
          params.pipelineOptions,
        );
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }

      const channels = params.rgbChannels;
      if (!channels) {
        // Best-effort fallback for sources without channels.
        const pixels = params.pixels;
        if (!pixels) return;
        processImage(
          pixels,
          params.width,
          params.height,
          params.stretch,
          params.colormap,
          params.blackPoint,
          params.whitePoint,
          params.gamma,
          params.outputBlack,
          params.outputWhite,
          params.brightness,
          params.contrast,
          params.mtfMidtone,
          params.curvePreset,
          params.stretchParams,
          params.pipelineOptions,
        );
        return;
      }

      // True-color rendering bypasses the scientific pipeline (v1).
      if (!shouldUseChunkedRgbRender(params.width, params.height)) {
        setIsProcessing(true);
        setProcessingError(null);
        try {
          const rgba = renderTrueColorFromRgbChannels({
            channels,
            width: params.width,
            height: params.height,
            sourceType: params.sourceType,
            stretch: params.stretch,
            stretchParams: params.stretchParams,
            blackPoint: params.blackPoint,
            whitePoint: params.whitePoint,
            gamma: params.gamma,
            outputBlack: params.outputBlack,
            outputWhite: params.outputWhite,
            brightness: params.brightness,
            contrast: params.contrast,
            mtfMidtone: params.mtfMidtone,
            curvePreset: params.curvePreset,
          });
          setRgbaData(rgba);
          setDisplayWidth(params.width);
          setDisplayHeight(params.height);
        } catch (e) {
          setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          setRgbaData(null);
        } finally {
          setIsProcessing(false);
        }
        return;
      }

      setIsProcessing(true);
      setProcessingError(null);
      const controller = new AbortController();
      abortRef.current = controller;

      renderTrueColorFromRgbChannelsChunked(
        {
          channels,
          width: params.width,
          height: params.height,
          sourceType: params.sourceType,
          stretch: params.stretch,
          stretchParams: params.stretchParams,
          blackPoint: params.blackPoint,
          whitePoint: params.whitePoint,
          gamma: params.gamma,
          outputBlack: params.outputBlack,
          outputWhite: params.outputWhite,
          brightness: params.brightness,
          contrast: params.contrast,
          mtfMidtone: params.mtfMidtone,
          curvePreset: params.curvePreset,
        },
        controller.signal,
      )
        .then((rgba) => {
          if (!controller.signal.aborted) {
            setRgbaData(rgba);
            setDisplayWidth(params.width);
            setDisplayHeight(params.height);
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setProcessingError(e instanceof Error ? e.message : "Image processing failed");
            setRgbaData(null);
          }
        })
        .finally(() => {
          setIsProcessing(false);
        });
    },
    [processImage, resolveLuminancePixels],
  );

  const processImagePreviewSource = useCallback(
    (params: {
      renderMode: ViewerRenderMode;
      sourceType?: ViewerRenderSourceType | null;
      pixels: Float32Array | null;
      rgbChannels?: ViewerRgbChannels | null;
      width: number;
      height: number;
      stretch: StretchType;
      colormap: ColormapType;
      blackPoint?: number;
      whitePoint?: number;
      gamma?: number;
      outputBlack?: number;
      outputWhite?: number;
      brightness?: number;
      contrast?: number;
      mtfMidtone?: number;
      curvePreset?: ViewerCurvePreset;
      stretchParams?: StretchParams;
      pipelineOptions?: PipelineProcessingOptions;
    }) => {
      if (params.renderMode !== "true-color") {
        const pixels = resolveLuminancePixels({
          sourceType: params.sourceType,
          pixels: params.pixels,
          rgbChannels: params.rgbChannels,
          width: params.width,
          height: params.height,
        });
        if (!pixels) return;
        processImagePreview(
          pixels,
          params.width,
          params.height,
          params.stretch,
          params.colormap,
          params.blackPoint,
          params.whitePoint,
          params.gamma,
          params.outputBlack,
          params.outputWhite,
          params.brightness,
          params.contrast,
          params.mtfMidtone,
          params.curvePreset,
          params.stretchParams,
          params.pipelineOptions,
        );
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }

      const channels = params.rgbChannels;
      if (!channels) {
        const pixels = params.pixels;
        if (!pixels) return;
        processImagePreview(
          pixels,
          params.width,
          params.height,
          params.stretch,
          params.colormap,
          params.blackPoint,
          params.whitePoint,
          params.gamma,
          params.outputBlack,
          params.outputWhite,
          params.brightness,
          params.contrast,
          params.mtfMidtone,
          params.curvePreset,
          params.stretchParams,
          params.pipelineOptions,
        );
        return;
      }

      if (!shouldUseChunkedRgbRender(params.width, params.height)) {
        processImageSource(params);
        return;
      }

      setIsProcessing(true);
      setProcessingError(null);

      try {
        const down = getPreviewChannels(channels, params.width, params.height, PREVIEW_MAX_DIM);
        const previewRgba = renderTrueColorFromRgbChannels({
          channels: down.channels,
          width: down.width,
          height: down.height,
          sourceType: params.sourceType,
          stretch: params.stretch,
          stretchParams: params.stretchParams,
          blackPoint: params.blackPoint,
          whitePoint: params.whitePoint,
          gamma: params.gamma,
          outputBlack: params.outputBlack,
          outputWhite: params.outputWhite,
          brightness: params.brightness,
          contrast: params.contrast,
          mtfMidtone: params.mtfMidtone,
          curvePreset: params.curvePreset,
        });
        setRgbaData(previewRgba);
        setDisplayWidth(down.width);
        setDisplayHeight(down.height);
      } catch {
        // continue with full render
      }

      const controller = new AbortController();
      abortRef.current = controller;

      renderTrueColorFromRgbChannelsChunked(
        {
          channels,
          width: params.width,
          height: params.height,
          sourceType: params.sourceType,
          stretch: params.stretch,
          stretchParams: params.stretchParams,
          blackPoint: params.blackPoint,
          whitePoint: params.whitePoint,
          gamma: params.gamma,
          outputBlack: params.outputBlack,
          outputWhite: params.outputWhite,
          brightness: params.brightness,
          contrast: params.contrast,
          mtfMidtone: params.mtfMidtone,
          curvePreset: params.curvePreset,
        },
        controller.signal,
      )
        .then((rgba) => {
          if (!controller.signal.aborted) {
            setRgbaData(rgba);
            setDisplayWidth(params.width);
            setDisplayHeight(params.height);
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setProcessingError(e instanceof Error ? e.message : "Image processing failed");
          }
        })
        .finally(() => {
          setIsProcessing(false);
        });
    },
    [getPreviewChannels, processImagePreview, processImageSource, resolveLuminancePixels],
  );

  const processImagePreviewOnlySource = useCallback(
    (params: {
      renderMode: ViewerRenderMode;
      sourceType?: ViewerRenderSourceType | null;
      pixels: Float32Array | null;
      rgbChannels?: ViewerRgbChannels | null;
      width: number;
      height: number;
      stretch: StretchType;
      colormap: ColormapType;
      blackPoint?: number;
      whitePoint?: number;
      gamma?: number;
      outputBlack?: number;
      outputWhite?: number;
      brightness?: number;
      contrast?: number;
      mtfMidtone?: number;
      curvePreset?: ViewerCurvePreset;
      stretchParams?: StretchParams;
    }) => {
      // Cancel any in-flight full-resolution render: the GPU path owns the main canvas.
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      setProcessingError(null);

      try {
        if (params.renderMode === "true-color" && params.rgbChannels) {
          const down = getPreviewChannels(
            params.rgbChannels,
            params.width,
            params.height,
            PREVIEW_MAX_DIM,
          );
          const previewRgba = renderTrueColorFromRgbChannels({
            channels: down.channels,
            width: down.width,
            height: down.height,
            sourceType: params.sourceType,
            stretch: params.stretch,
            stretchParams: params.stretchParams,
            blackPoint: params.blackPoint,
            whitePoint: params.whitePoint,
            gamma: params.gamma,
            outputBlack: params.outputBlack,
            outputWhite: params.outputWhite,
            brightness: params.brightness,
            contrast: params.contrast,
            mtfMidtone: params.mtfMidtone,
            curvePreset: params.curvePreset,
          });
          setRgbaData(previewRgba);
          setDisplayWidth(down.width);
          setDisplayHeight(down.height);
          return;
        }

        const pixels = resolveLuminancePixels({
          sourceType: params.sourceType,
          pixels: params.pixels,
          rgbChannels: params.rgbChannels,
          width: params.width,
          height: params.height,
        });
        if (!pixels) return;

        const down = getPreviewPixels(pixels, params.width, params.height, PREVIEW_MAX_DIM);
        const rgba = fitsToRGBA(down.pixels, down.width, down.height, {
          stretch: params.stretch,
          stretchParams: params.stretchParams,
          colormap: params.colormap,
          blackPoint: params.blackPoint ?? 0,
          whitePoint: params.whitePoint ?? 1,
          gamma: params.gamma ?? 1,
          outputBlack: params.outputBlack,
          outputWhite: params.outputWhite,
          brightness: params.brightness,
          contrast: params.contrast,
          mtfMidtone: params.mtfMidtone,
          curvePreset: params.curvePreset,
        });
        setRgbaData(rgba);
        setDisplayWidth(down.width);
        setDisplayHeight(down.height);
      } catch (e) {
        setProcessingError(e instanceof Error ? e.message : "Image processing failed");
      }
    },
    [getPreviewChannels, getPreviewPixels, resolveLuminancePixels],
  );

  const getHistogram = useCallback((pixels: Float32Array, bins: number = 256) => {
    setHistogram(calculateHistogram(pixels, bins));
  }, []);

  const getStats = useCallback((pixels: Float32Array) => {
    setStats(calculateStats(pixels));
  }, []);

  const getStatsAndHistogram = useCallback(
    (
      pixels: Float32Array,
      bins: number = 256,
      rgbChannels?: { r: Float32Array; g: Float32Array; b: Float32Array } | null,
    ) => {
      if (pendingTask.current) {
        pendingTask.current.cancel();
      }
      pendingTask.current = InteractionManager.runAfterInteractions(() => {
        const s = calculateStats(pixels);
        setStats(s);
        const range = { min: s.min, max: s.max };
        setHistogram(calculateHistogram(pixels, bins, range));
        if (rgbChannels) {
          setRgbHistogram(calculateChannelHistograms(rgbChannels, bins, range));
        } else {
          setRgbHistogram(null);
        }
        pendingTask.current = null;
      });
    },
    [],
  );

  const getRegionHistogram = useCallback(
    (
      pixels: Float32Array,
      width: number,
      region: { x: number; y: number; w: number; h: number },
      bins: number = 256,
    ) => {
      const globalRange = stats ? { min: stats.min, max: stats.max } : undefined;
      setRegionStats(calculateRegionStats(pixels, width, region.x, region.y, region.w, region.h));
      setRegionHistogram(
        calculateRegionHistogram(
          pixels,
          width,
          region.x,
          region.y,
          region.w,
          region.h,
          bins,
          globalRange,
        ),
      );
    },
    [stats],
  );

  const clearRegionHistogram = useCallback(() => {
    setRegionHistogram(null);
    setRegionStats(null);
  }, []);

  const reset = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (pendingTask.current) {
      pendingTask.current.cancel();
      pendingTask.current = null;
    }
    setRgbaData(null);
    setDisplayWidth(0);
    setDisplayHeight(0);
    setStats(null);
    setRegionStats(null);
    setHistogram(null);
    setRgbHistogram(null);
    setRegionHistogram(null);
    setIsProcessing(false);
    setProcessingError(null);
    extentCacheRef.current = null;
    luminanceCacheRef.current = null;
    previewPixelsCacheRef.current = null;
    previewChannelsCacheRef.current = null;
  }, []);

  return {
    rgbaData,
    displayWidth,
    displayHeight,
    stats,
    regionStats,
    histogram,
    rgbHistogram,
    regionHistogram,
    isProcessing,
    processingError,
    processImage,
    processImagePreview,
    processImageSource,
    processImagePreviewSource,
    processImagePreviewOnlySource,
    getHistogram,
    getStats,
    getStatsAndHistogram,
    getRegionHistogram,
    clearRegionHistogram,
    reset,
  };
}
