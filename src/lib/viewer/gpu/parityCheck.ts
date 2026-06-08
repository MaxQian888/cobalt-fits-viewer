/**
 * GPU↔CPU 像素回读自检（开发期验证）
 *
 * 无 GPU 的单元测试只能保证 LUT 数学等价（见 lutBuilder 黄金测试），无法证明
 * Skia RuntimeEffect + RGBA_F16 纹理在真机 GPU 上确实渲染正确。本模块在设备上
 * 离屏渲染亮度着色器、读回 RGBA，与 fitsToRGBA 的 CPU 输出逐像素对比，量化偏差。
 *
 * comparePixels 是纯函数、可单测；verifyGpuLuminanceParity 依赖 GPU 离屏渲染，
 * 在不支持的环境（含 jest）优雅返回 reason。
 */

import {
  Skia,
  ColorType,
  AlphaType,
  TileMode,
  FilterMode,
  MipmapMode,
} from "@shopify/react-native-skia";
import type {
  ColormapType,
  ProcessingAlgorithmProfile,
  StretchParams,
  StretchType,
  ViewerCurvePreset,
} from "../../fits/types";
import { getExtent, resolveBlackWhitePoints } from "../../converter/stretchAlgorithms";
import { fitsToRGBA, downsamplePixels } from "../../converter/formatConverter";
import { packLuminanceToF16Rgba } from "./floatTexture";
import { buildLuminanceLut, GPU_LUT_SIZE } from "./lutBuilder";
import { getLuminanceEffect } from "./shaders";

export interface PixelDiff {
  /** 最大单通道绝对差（0–255） */
  maxDelta: number;
  /** RGB 通道平均绝对差 */
  meanDelta: number;
  /** 至少一个通道差超过阈值的像素数 */
  mismatchCount: number;
  /** 参与对比的像素数 */
  sampleCount: number;
}

export interface GpuParityReport extends PixelDiff {
  ok: boolean;
  threshold: number;
  /** 无法运行 GPU 渲染时的原因（effect 未编译 / 离屏 surface 不可用 / 纹理创建失败） */
  reason?: "effect-unavailable" | "image-failed" | "surface-unavailable" | "readback-failed";
}

/**
 * 逐像素对比两张 RGBA 字节缓冲（忽略 alpha——着色器与 fitsToRGBA 都输出不透明）。
 */
export function comparePixels(
  gpu: Uint8Array | Uint8ClampedArray,
  cpu: Uint8Array | Uint8ClampedArray,
  threshold: number,
): PixelDiff {
  const n = Math.min(gpu.length, cpu.length);
  const pixelCount = Math.floor(n / 4);
  let maxDelta = 0;
  let sumDelta = 0;
  let mismatchCount = 0;

  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    let pixelMismatch = false;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(gpu[off + c] - cpu[off + c]);
      if (d > maxDelta) maxDelta = d;
      sumDelta += d;
      if (d > threshold) pixelMismatch = true;
    }
    if (pixelMismatch) mismatchCount++;
  }

  return {
    maxDelta,
    meanDelta: pixelCount > 0 ? sumDelta / (pixelCount * 3) : 0,
    mismatchCount,
    sampleCount: pixelCount,
  };
}

export interface GpuParityParams {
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
  profile?: ProcessingAlgorithmProfile;
  /** 对比采样的最长边（默认 128，足以暴露 GPU 渲染错误且快） */
  sampleDim?: number;
  /** ok 判定阈值：maxDelta ≤ threshold（默认 8，覆盖 F16 + 输入量化误差） */
  threshold?: number;
}

function failure(
  reason: NonNullable<GpuParityReport["reason"]>,
  threshold: number,
): GpuParityReport {
  return {
    ok: false,
    reason,
    threshold,
    maxDelta: 0,
    meanDelta: 0,
    mismatchCount: 0,
    sampleCount: 0,
  };
}

/**
 * 在设备上离屏渲染亮度 GPU 着色器并与 fitsToRGBA 对比。
 * 返回逐像素偏差报告；GPU 不可用时返回带 reason 的失败报告。
 */
export function verifyGpuLuminanceParity(params: GpuParityParams): GpuParityReport {
  const threshold = params.threshold ?? 8;
  const sampleDim = params.sampleDim ?? 128;

  const effect = getLuminanceEffect();
  if (!effect) return failure("effect-unavailable", threshold);

  // Downsample to a small tile: a GPU rendering error shows up at any resolution
  // and a 128² readback is fast.
  const down = downsamplePixels(params.pixels, params.width, params.height, sampleDim);
  const sp = down.pixels;
  const sw = down.width;
  const sh = down.height;

  const [rawMin, rawMax] = getExtent(sp);
  const { bp, wp } = resolveBlackWhitePoints(
    sp,
    params.stretch,
    rawMin,
    rawMax,
    params.blackPoint ?? 0,
    params.whitePoint ?? 1,
    params.stretchParams,
  );

  // GPU inputs: F16 data texture + baked tone LUT (same builders the viewer uses).
  const dataBytes = packLuminanceToF16Rgba(sp, rawMin, rawMax);
  const dataImage = Skia.Image.MakeImage(
    { width: sw, height: sh, alphaType: AlphaType.Unpremul, colorType: ColorType.RGBA_F16 },
    Skia.Data.fromBytes(
      new Uint8Array(dataBytes.buffer, dataBytes.byteOffset, dataBytes.byteLength),
    ),
    sw * 8,
  );
  if (!dataImage) return failure("image-failed", threshold);

  const lutBytes = buildLuminanceLut({
    rawMin,
    rawMax,
    bp,
    wp,
    stretch: params.stretch,
    stretchParams: params.stretchParams,
    colormap: params.colormap,
    gamma: params.gamma,
    outputBlack: params.outputBlack,
    outputWhite: params.outputWhite,
    brightness: params.brightness,
    contrast: params.contrast,
    mtfMidtone: params.mtfMidtone,
    curvePreset: params.curvePreset,
    profile: params.profile,
  });
  const lutImage = Skia.Image.MakeImage(
    {
      width: GPU_LUT_SIZE,
      height: 1,
      alphaType: AlphaType.Unpremul,
      colorType: ColorType.RGBA_8888,
    },
    Skia.Data.fromBytes(lutBytes),
    GPU_LUT_SIZE * 4,
  );
  if (!lutImage) return failure("image-failed", threshold);

  const surface = Skia.Surface?.MakeOffscreen?.(sw, sh);
  if (!surface) return failure("surface-unavailable", threshold);

  // Data texture sampled 1:1 (nearest); LUT sampled nearest to match Math.round.
  const dataShader = dataImage.makeShaderOptions(
    TileMode.Clamp,
    TileMode.Clamp,
    FilterMode.Nearest,
    MipmapMode.None,
  );
  const lutShader = lutImage.makeShaderOptions(
    TileMode.Clamp,
    TileMode.Clamp,
    FilterMode.Nearest,
    MipmapMode.None,
  );
  // The luminance shader declares only `uniform shader` inputs (no scalar
  // uniforms), so the uniform value array is empty.
  const shader = effect.makeShaderWithChildren([], [dataShader, lutShader]);

  const paint = Skia.Paint();
  paint.setShader(shader);
  const canvas = surface.getCanvas();
  canvas.drawRect(Skia.XYWHRect(0, 0, sw, sh), paint);
  surface.flush();

  const snapshot = surface.makeImageSnapshot();
  const gpuPixels = snapshot.readPixels(0, 0, {
    width: sw,
    height: sh,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!gpuPixels) return failure("readback-failed", threshold);

  const cpuPixels = fitsToRGBA(sp, sw, sh, {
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
    profile: params.profile,
    precomputedExtent: [rawMin, rawMax],
  });

  const diff = comparePixels(gpuPixels as Uint8Array, cpuPixels, threshold);
  return { ...diff, threshold, ok: diff.maxDelta <= threshold };
}
