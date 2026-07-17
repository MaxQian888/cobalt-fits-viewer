import type {
  ColormapType,
  ProcessingAlgorithmProfile,
  ProcessingPipelineSnapshot,
  StretchParams,
  StretchType,
  ViewerCurvePreset,
} from "../fits/types";
import { downsamplePixels, fitsToRGBA } from "../converter/formatConverter";
import { getColormapLUT, LUT_SIZE } from "../converter/colormaps";
import {
  applyViewerTone,
  getStretchFn,
  resolveBlackWhitePoints,
} from "../converter/stretchAlgorithms";
import { executeProcessingPipeline } from "../processing/executor";
import { normalizeProcessingPipelineSnapshot } from "../processing/recipe";
import type { ViewerRgbChannels, ViewerRenderSourceType } from "./renderMode";

const RGB_PREVIEW_MAX_DIM = 512;
const RGB_LARGE_IMAGE_THRESHOLD = 2_000_000;
const CHUNK_SIZE = 1_000_000;

// 超过该像素数时，把三通道共用的色调链烘焙为传递 LUT 后查表，
// 替代逐像素 ×3 通道的函数调用链。量化粒度 65536，误差低于 GPU 路径
// 已在使用的 4096 项 LUT；小图保持精确路径（黄金测试逐字节不变）。
const TONE_LUT_MIN_PIXELS = 262_144;
const TRANSFER_LUT_SIZE = 65_536;
const TRANSFER_LUT_MAX = TRANSFER_LUT_SIZE - 1;

interface ChannelToneParams {
  stretchFn: (v: number) => number;
  applyGamma: boolean;
  invGamma: number;
  hasOutputLevels: boolean;
  outBlack: number;
  outWhite: number;
  brightness: number;
  contrast: number;
  mtfMidtone: number;
  curvePreset: ViewerCurvePreset;
}

/** 烘焙单通道传递 LUT：归一化输入 j/TRANSFER_LUT_MAX → 输出字节。 */
function bakeChannelTransferLut(tone: ChannelToneParams): Uint8Array {
  const lut = new Uint8Array(TRANSFER_LUT_SIZE);
  for (let j = 0; j < TRANSFER_LUT_SIZE; j++) {
    let v = tone.stretchFn(j / TRANSFER_LUT_MAX);
    if (tone.applyGamma) v = Math.pow(v, tone.invGamma);
    if (tone.hasOutputLevels) v = tone.outBlack + v * (tone.outWhite - tone.outBlack);
    v = applyViewerTone(
      clamp01(v),
      tone.brightness,
      tone.contrast,
      tone.mtfMidtone,
      tone.curvePreset,
    );
    lut[j] = clampToByte(v * 255);
  }
  return lut;
}

/** 用传递 LUT 把三通道像素 [start, end) 映射进 rgba（NaN 与负值同精确路径钳到 0）。 */
function mapChannelsThroughTransferLut(
  channels: ViewerRgbChannels,
  start: number,
  end: number,
  rgba: Uint8ClampedArray,
  transferLut: Uint8Array,
  bp: number,
  safeSpan: number,
): void {
  const scale = TRANSFER_LUT_MAX / safeSpan;
  const chR = channels.r;
  const chG = channels.g;
  const chB = channels.b;
  for (let i = start; i < end; i++) {
    const off = i * 4;
    let fr = (chR[i] - bp) * scale;
    if (!(fr > 0)) fr = 0;
    else if (fr > TRANSFER_LUT_MAX) fr = TRANSFER_LUT_MAX;
    let fg = (chG[i] - bp) * scale;
    if (!(fg > 0)) fg = 0;
    else if (fg > TRANSFER_LUT_MAX) fg = TRANSFER_LUT_MAX;
    let fb = (chB[i] - bp) * scale;
    if (!(fb > 0)) fb = 0;
    else if (fb > TRANSFER_LUT_MAX) fb = TRANSFER_LUT_MAX;
    rgba[off] = transferLut[(fr + 0.5) | 0];
    rgba[off + 1] = transferLut[(fg + 0.5) | 0];
    rgba[off + 2] = transferLut[(fb + 0.5) | 0];
    rgba[off + 3] = 255;
  }
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function clampToByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

function normalizeRgbChannelCount(
  channels: ViewerRgbChannels,
  width: number,
  height: number,
): number {
  const expected = Math.max(0, Math.floor(width * height));
  const n = Math.min(channels.r.length, channels.g.length, channels.b.length);
  return expected > 0 ? Math.min(n, expected) : n;
}

export function rgbChannelsToLuminance(
  channels: ViewerRgbChannels,
  width: number,
  height: number,
): Float32Array {
  const n = normalizeRgbChannelCount(channels, width, height);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = channels.r[i];
    const g = channels.g[i];
    const b = channels.b[i];
    out[i] = r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  return out;
}

export function computeLuminanceExtent(channels: ViewerRgbChannels, n: number): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const r = channels.r[i];
    const g = channels.g[i];
    const b = channels.b[i];
    const v = r * 0.2126 + g * 0.7152 + b * 0.0722;
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 0];
  return [min, max];
}

export function sampleLuminance(
  channels: ViewerRgbChannels,
  n: number,
  maxSamples: number,
): Float32Array {
  if (n <= 0) return new Float32Array(0);
  const safeMax = Math.max(1, Math.floor(maxSamples));
  const stride = Math.max(1, Math.floor(n / safeMax));
  const sampled: number[] = [];
  for (let i = 0; i < n; i += stride) {
    const r = channels.r[i];
    const g = channels.g[i];
    const b = channels.b[i];
    const v = r * 0.2126 + g * 0.7152 + b * 0.0722;
    if (Number.isFinite(v)) sampled.push(v);
    if (sampled.length >= safeMax) break;
  }
  return new Float32Array(sampled);
}

export function downsampleRgbChannels(
  channels: ViewerRgbChannels,
  srcWidth: number,
  srcHeight: number,
  targetMaxDim: number,
): { channels: ViewerRgbChannels; width: number; height: number } {
  const r = downsamplePixels(channels.r, srcWidth, srcHeight, targetMaxDim);
  const g = downsamplePixels(channels.g, srcWidth, srcHeight, targetMaxDim);
  const b = downsamplePixels(channels.b, srcWidth, srcHeight, targetMaxDim);
  return {
    channels: { r: r.pixels, g: g.pixels, b: b.pixels },
    width: r.width,
    height: r.height,
  };
}

export function renderScientificLuminanceRgba(params: {
  pixels: Float32Array;
  width: number;
  height: number;
  stretch: StretchType;
  stretchParams?: StretchParams;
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
  pipeline?: {
    profile?: ProcessingAlgorithmProfile;
    recipe?: ProcessingPipelineSnapshot | null;
  };
  mode?: "full" | "preview";
  previewMaxDimension?: number;
}): { rgbaData: Uint8ClampedArray; width: number; height: number } {
  const normalized = normalizeProcessingPipelineSnapshot(
    params.pipeline?.recipe,
    params.pipeline?.profile,
  );
  const recipeEnabled = normalized.scientificNodes.length > 0 || normalized.colorNodes.length > 0;
  const effectiveProfile = params.pipeline?.profile ?? normalized.profile;

  let pixels = params.pixels;
  let width = params.width;
  let height = params.height;

  const mode = params.mode ?? "full";
  const previewMaxDimension = params.previewMaxDimension;
  if (mode === "preview" && previewMaxDimension) {
    const down = downsamplePixels(pixels, width, height, previewMaxDimension);
    pixels = down.pixels;
    width = down.width;
    height = down.height;
  }

  const renderOptions = {
    stretch: params.stretch,
    stretchParams: params.stretchParams,
    colormap: params.colormap,
    blackPoint: params.blackPoint ?? 0,
    whitePoint: params.whitePoint ?? 1,
    gamma: params.gamma ?? 1,
    outputBlack: params.outputBlack ?? 0,
    outputWhite: params.outputWhite ?? 1,
    brightness: params.brightness ?? 0,
    contrast: params.contrast ?? 1,
    mtfMidtone: params.mtfMidtone ?? 0.5,
    curvePreset: params.curvePreset ?? "linear",
    profile: effectiveProfile,
  };

  if (recipeEnabled) {
    const result = executeProcessingPipeline({
      input: { pixels, width, height },
      snapshot: normalized,
      renderOptions,
      options: {
        mode,
        ...(mode === "preview" && previewMaxDimension ? { previewMaxDimension } : {}),
      },
    });
    return {
      rgbaData: result.colorOutput.rgbaData,
      width: result.colorOutput.width,
      height: result.colorOutput.height,
    };
  }

  return {
    rgbaData: fitsToRGBA(pixels, width, height, renderOptions),
    width,
    height,
  };
}

export function renderTrueColorFromRgbChannels(params: {
  channels: ViewerRgbChannels;
  width: number;
  height: number;
  sourceType?: ViewerRenderSourceType | null;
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
}): Uint8ClampedArray {
  const n = normalizeRgbChannelCount(params.channels, params.width, params.height);
  const rgba = new Uint8ClampedArray(n * 4);
  if (n === 0) return rgba;

  const isRaster = params.sourceType === "raster";
  const stretch = isRaster ? ("linear" as const) : params.stretch;
  const stretchFn = getStretchFn(stretch, params.stretchParams);

  const blackPoint = params.blackPoint ?? 0;
  const whitePoint = params.whitePoint ?? 1;

  let bp = 0;
  let wp = 1;
  if (isRaster) {
    // Raster inputs are already display-ready in [0,1]; treat bp/wp as input levels.
    const baseMin = 0;
    const baseMax = 1;
    const span = baseMax - baseMin;
    bp = baseMin + clamp01(blackPoint) * span;
    wp = baseMin + clamp01(whitePoint) * span;
  } else {
    const [rawMin, rawMax] = computeLuminanceExtent(params.channels, n);
    const sample = sampleLuminance(params.channels, n, 50_000);
    const points = resolveBlackWhitePoints(
      sample,
      stretch,
      rawMin,
      rawMax,
      blackPoint,
      whitePoint,
      params.stretchParams,
    );
    bp = points.bp;
    wp = points.wp;
  }

  const span = wp - bp;
  const safeSpan = Number.isFinite(span) && Math.abs(span) > 1e-12 ? span : 1;

  const gamma = params.gamma ?? 1;
  const invGamma = gamma !== 1 && gamma > 0 ? 1 / gamma : 1;
  const applyGamma = gamma !== 1 && gamma > 0;
  const outBlack = params.outputBlack ?? 0;
  const outWhite = params.outputWhite ?? 1;
  const hasOutputLevels = outBlack !== 0 || outWhite !== 1;
  const brightness = params.brightness ?? 0;
  const contrast = params.contrast ?? 1;
  const mtfMidtone = params.mtfMidtone ?? 0.5;
  const curvePreset = params.curvePreset ?? "linear";

  if (n >= TONE_LUT_MIN_PIXELS) {
    const transferLut = bakeChannelTransferLut({
      stretchFn,
      applyGamma,
      invGamma,
      hasOutputLevels,
      outBlack,
      outWhite,
      brightness,
      contrast,
      mtfMidtone,
      curvePreset,
    });
    mapChannelsThroughTransferLut(params.channels, 0, n, rgba, transferLut, bp, safeSpan);
    return rgba;
  }

  for (let i = 0; i < n; i++) {
    const off = i * 4;

    let r = (params.channels.r[i] - bp) / safeSpan;
    let g = (params.channels.g[i] - bp) / safeSpan;
    let b = (params.channels.b[i] - bp) / safeSpan;

    r = stretchFn(clamp01(r));
    g = stretchFn(clamp01(g));
    b = stretchFn(clamp01(b));

    if (applyGamma) {
      r = Math.pow(r, invGamma);
      g = Math.pow(g, invGamma);
      b = Math.pow(b, invGamma);
    }

    if (hasOutputLevels) {
      r = outBlack + r * (outWhite - outBlack);
      g = outBlack + g * (outWhite - outBlack);
      b = outBlack + b * (outWhite - outBlack);
    }

    r = applyViewerTone(clamp01(r), brightness, contrast, mtfMidtone, curvePreset);
    g = applyViewerTone(clamp01(g), brightness, contrast, mtfMidtone, curvePreset);
    b = applyViewerTone(clamp01(b), brightness, contrast, mtfMidtone, curvePreset);

    rgba[off] = clampToByte(r * 255);
    rgba[off + 1] = clampToByte(g * 255);
    rgba[off + 2] = clampToByte(b * 255);
    rgba[off + 3] = 255;
  }

  return rgba;
}

export async function renderTrueColorFromRgbChannelsChunked(
  params: {
    channels: ViewerRgbChannels;
    width: number;
    height: number;
    sourceType?: ViewerRenderSourceType | null;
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
  },
  signal?: AbortSignal,
): Promise<Uint8ClampedArray> {
  const n = normalizeRgbChannelCount(params.channels, params.width, params.height);
  const rgba = new Uint8ClampedArray(n * 4);
  if (n === 0) return rgba;

  const isRaster = params.sourceType === "raster";
  const stretch = isRaster ? ("linear" as const) : params.stretch;
  const stretchFn = getStretchFn(stretch, params.stretchParams);

  const blackPoint = params.blackPoint ?? 0;
  const whitePoint = params.whitePoint ?? 1;

  let bp = 0;
  let wp = 1;
  if (isRaster) {
    const baseMin = 0;
    const baseMax = 1;
    const span = baseMax - baseMin;
    bp = baseMin + clamp01(blackPoint) * span;
    wp = baseMin + clamp01(whitePoint) * span;
  } else {
    // Compute luminance extent in chunks to keep the UI responsive.
    let min = Infinity;
    let max = -Infinity;
    for (let start = 0; start < n; start += CHUNK_SIZE) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const end = Math.min(start + CHUNK_SIZE, n);
      for (let i = start; i < end; i++) {
        const r = params.channels.r[i];
        const g = params.channels.g[i];
        const b = params.channels.b[i];
        const v = r * 0.2126 + g * 0.7152 + b * 0.0722;
        if (!Number.isFinite(v)) continue;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      if (start + CHUNK_SIZE < n) await yieldToMain();
    }
    const rawMin = Number.isFinite(min) ? min : 0;
    const rawMax = Number.isFinite(max) ? max : rawMin;
    const sample = sampleLuminance(params.channels, n, 50_000);
    const points = resolveBlackWhitePoints(
      sample,
      stretch,
      rawMin,
      rawMax,
      blackPoint,
      whitePoint,
      params.stretchParams,
    );
    bp = points.bp;
    wp = points.wp;
  }

  const span = wp - bp;
  const safeSpan = Number.isFinite(span) && Math.abs(span) > 1e-12 ? span : 1;

  const gamma = params.gamma ?? 1;
  const invGamma = gamma !== 1 && gamma > 0 ? 1 / gamma : 1;
  const applyGamma = gamma !== 1 && gamma > 0;
  const outBlack = params.outputBlack ?? 0;
  const outWhite = params.outputWhite ?? 1;
  const hasOutputLevels = outBlack !== 0 || outWhite !== 1;
  const brightness = params.brightness ?? 0;
  const contrast = params.contrast ?? 1;
  const mtfMidtone = params.mtfMidtone ?? 0.5;
  const curvePreset = params.curvePreset ?? "linear";

  const transferLut =
    n >= TONE_LUT_MIN_PIXELS
      ? bakeChannelTransferLut({
          stretchFn,
          applyGamma,
          invGamma,
          hasOutputLevels,
          outBlack,
          outWhite,
          brightness,
          contrast,
          mtfMidtone,
          curvePreset,
        })
      : null;

  for (let start = 0; start < n; start += CHUNK_SIZE) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const end = Math.min(start + CHUNK_SIZE, n);
    if (transferLut) {
      mapChannelsThroughTransferLut(params.channels, start, end, rgba, transferLut, bp, safeSpan);
      if (start + CHUNK_SIZE < n) await yieldToMain();
      continue;
    }
    for (let i = start; i < end; i++) {
      const off = i * 4;

      let r = (params.channels.r[i] - bp) / safeSpan;
      let g = (params.channels.g[i] - bp) / safeSpan;
      let b = (params.channels.b[i] - bp) / safeSpan;

      r = stretchFn(clamp01(r));
      g = stretchFn(clamp01(g));
      b = stretchFn(clamp01(b));

      if (applyGamma) {
        r = Math.pow(r, invGamma);
        g = Math.pow(g, invGamma);
        b = Math.pow(b, invGamma);
      }

      if (hasOutputLevels) {
        r = outBlack + r * (outWhite - outBlack);
        g = outBlack + g * (outWhite - outBlack);
        b = outBlack + b * (outWhite - outBlack);
      }

      r = applyViewerTone(clamp01(r), brightness, contrast, mtfMidtone, curvePreset);
      g = applyViewerTone(clamp01(g), brightness, contrast, mtfMidtone, curvePreset);
      b = applyViewerTone(clamp01(b), brightness, contrast, mtfMidtone, curvePreset);

      rgba[off] = clampToByte(r * 255);
      rgba[off + 1] = clampToByte(g * 255);
      rgba[off + 2] = clampToByte(b * 255);
      rgba[off + 3] = 255;
    }
    if (start + CHUNK_SIZE < n) await yieldToMain();
  }

  return rgba;
}

export function renderTrueColorPreviewFromRgbChannels(params: {
  channels: ViewerRgbChannels;
  width: number;
  height: number;
  sourceType?: ViewerRenderSourceType | null;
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
  previewMaxDimension?: number;
}): { rgbaData: Uint8ClampedArray; width: number; height: number } {
  const previewMaxDimension = params.previewMaxDimension ?? RGB_PREVIEW_MAX_DIM;
  const down = downsampleRgbChannels(
    params.channels,
    params.width,
    params.height,
    previewMaxDimension,
  );
  return {
    rgbaData: renderTrueColorFromRgbChannels({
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
    }),
    width: down.width,
    height: down.height,
  };
}

export function shouldUseChunkedRgbRender(width: number, height: number): boolean {
  return width * height > RGB_LARGE_IMAGE_THRESHOLD;
}

export function rgbChannelsToLuminanceRgba(params: {
  channels: ViewerRgbChannels;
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
  profile?: ProcessingAlgorithmProfile;
}): Uint8ClampedArray {
  const n = normalizeRgbChannelCount(params.channels, params.width, params.height);
  const rgba = new Uint8ClampedArray(n * 4);
  if (n === 0) return rgba;

  const [rawMin, rawMax] = computeLuminanceExtent(params.channels, n);
  const sample = sampleLuminance(params.channels, n, 50_000);
  const { bp, wp } = resolveBlackWhitePoints(
    sample,
    params.stretch,
    rawMin,
    rawMax,
    params.blackPoint ?? 0,
    params.whitePoint ?? 1,
  );
  const span = wp - bp;
  const safeSpan = Number.isFinite(span) && Math.abs(span) > 1e-12 ? span : 1;

  const gamma = params.gamma ?? 1;
  const invGamma = gamma !== 1 && gamma > 0 ? 1 / gamma : 1;
  const applyGamma = gamma !== 1 && gamma > 0;
  const outBlack = params.outputBlack ?? 0;
  const outWhite = params.outputWhite ?? 1;
  const hasOutputLevels = outBlack !== 0 || outWhite !== 1;
  const brightness = params.brightness ?? 0;
  const contrast = params.contrast ?? 1;
  const mtfMidtone = params.mtfMidtone ?? 0.5;
  const curvePreset = params.curvePreset ?? "linear";

  const stretchFn = getStretchFn(params.stretch);
  const lut = getColormapLUT(params.colormap, params.profile ?? "standard");
  const lutMax = LUT_SIZE - 1;

  for (let i = 0; i < n; i++) {
    const luma =
      params.channels.r[i] * 0.2126 + params.channels.g[i] * 0.7152 + params.channels.b[i] * 0.0722;
    let v = (luma - bp) / safeSpan;
    v = stretchFn(clamp01(v));
    if (applyGamma) v = Math.pow(v, invGamma);
    if (hasOutputLevels) v = outBlack + v * (outWhite - outBlack);
    v = applyViewerTone(clamp01(v), brightness, contrast, mtfMidtone, curvePreset);
    const idx = Math.round(clamp01(v) * lutMax) * 3;
    const off = i * 4;
    rgba[off] = lut[idx];
    rgba[off + 1] = lut[idx + 1];
    rgba[off + 2] = lut[idx + 2];
    rgba[off + 3] = 255;
  }

  return rgba;
}
