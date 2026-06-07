/**
 * 色调参数 → GPU_LUT_SIZE×1 色调 LUT SkImage
 *
 * 滑块每次变化重建（构建 4096 项 LUT 为亚毫秒级），dataImage 不动 ——
 * 这正是 GPU 路径实时响应的来源。
 * bp/wp 解析（含 zscale/percentile 统计）保持在 JS，与 CPU 路径完全一致：
 * - 亮度模式：resolveBlackWhitePoints(全像素)（zscale/percentile 内部有按
 *   像素数组身份的缓存，重复调用开销极小）
 * - true-color：与 renderTrueColorFromRgbChannels 相同的亮度采样统计
 */

import { useMemo } from "react";
import { AlphaType, ColorType, Skia, type SkImage } from "@shopify/react-native-skia";
import type {
  ColormapType,
  ProcessingAlgorithmProfile,
  StretchParams,
  StretchType,
  ViewerCurvePreset,
} from "../../lib/fits/types";
import { resolveBlackWhitePoints } from "../../lib/converter/stretchAlgorithms";
import { computeLuminanceExtent, sampleLuminance } from "../../lib/viewer/rendering";
import { buildLuminanceLut, buildTransferLut, GPU_LUT_SIZE } from "../../lib/viewer/gpu/lutBuilder";
import type { ViewerRgbChannels } from "../../lib/viewer/renderMode";
import type { FitsGpuSource, GpuRenderMode } from "./useFitsGpuSource";
import { LOG_TAGS, Logger } from "../../lib/logger";

const TRUE_COLOR_STATS_SAMPLES = 50_000;

export function useToneLutImage(params: {
  enabled: boolean;
  mode: GpuRenderMode;
  source: FitsGpuSource | null;
  pixels: Float32Array | null;
  rgbChannels: ViewerRgbChannels | null;
  width: number;
  height: number;
  stretch: StretchType;
  stretchParams?: StretchParams;
  blackPoint?: number;
  whitePoint?: number;
  gamma?: number;
  outputBlack?: number;
  outputWhite?: number;
  brightness?: number;
  contrast?: number;
  mtfMidtone?: number;
  curvePreset?: ViewerCurvePreset;
  colormap: ColormapType;
  profile?: ProcessingAlgorithmProfile;
}): SkImage | null {
  const {
    enabled,
    mode,
    source,
    pixels,
    rgbChannels,
    width,
    height,
    stretch,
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
    profile,
  } = params;

  // bp/wp 统计输入：按数据身份 memoize，滑块变化时不重算（true-color 的
  // 亮度采样是 O(n)，必须避免每次 LUT 重建都执行）。
  const statsInput = useMemo(() => {
    if (!enabled) return null;
    if (mode === "true-color") {
      if (!rgbChannels) return null;
      const expected = Math.max(0, Math.floor(width * height));
      const n = Math.min(
        rgbChannels.r.length,
        rgbChannels.g.length,
        rgbChannels.b.length,
        expected > 0 ? expected : Number.POSITIVE_INFINITY,
      );
      const [statsMin, statsMax] = computeLuminanceExtent(rgbChannels, n);
      const statsPixels = sampleLuminance(rgbChannels, n, TRUE_COLOR_STATS_SAMPLES);
      return { statsPixels, statsMin, statsMax };
    }
    if (!pixels || !source) return null;
    // 亮度模式：统计域 == 纹理归一化域（同一 getExtent 结果）。
    return { statsPixels: pixels, statsMin: source.rawMin, statsMax: source.rawMax };
  }, [enabled, mode, pixels, rgbChannels, width, height, source]);

  return useMemo(() => {
    if (!enabled || !source || !statsInput) return null;

    const { bp, wp } = resolveBlackWhitePoints(
      statsInput.statsPixels,
      stretch,
      statsInput.statsMin,
      statsInput.statsMax,
      blackPoint ?? 0,
      whitePoint ?? 1,
      stretchParams,
    );

    const toneParams = {
      rawMin: source.rawMin,
      rawMax: source.rawMax,
      bp,
      wp,
      stretch,
      stretchParams,
      gamma,
      outputBlack,
      outputWhite,
      brightness,
      contrast,
      mtfMidtone,
      curvePreset,
    };

    const lutBytes =
      mode === "true-color"
        ? buildTransferLut(toneParams)
        : buildLuminanceLut({ ...toneParams, colormap, profile });

    try {
      const data = Skia.Data.fromBytes(lutBytes);
      return Skia.Image.MakeImage(
        {
          width: GPU_LUT_SIZE,
          height: 1,
          alphaType: AlphaType.Unpremul,
          colorType: ColorType.RGBA_8888,
        },
        data,
        GPU_LUT_SIZE * 4,
      );
    } catch (error) {
      Logger.warn(LOG_TAGS.Viewer, "useToneLutImage: LUT MakeImage failed", error);
      return null;
    }
  }, [
    enabled,
    mode,
    source,
    statsInput,
    stretch,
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
    profile,
  ]);
}
