/**
 * GPU 色调 LUT 烘焙
 *
 * 把整条色调链（bp/wp 重映射 → stretch → gamma → output levels →
 * brightness/contrast/MTF/curve → colormap）烘焙进一张 GPU_LUT_SIZE×1 的
 * RGBA LUT。滑块变化时重算 LUT（亚毫秒级），shader 只需一次 LUT 采样。
 *
 * LUT 输入域：数据纹理中的归一化值 rawNorm = (raw - rawMin) / (rawMax - rawMin)。
 * 与 floatTexture.ts 的归一化保持一致。
 *
 * 色调数学完全复用 createToneScalar（与 fitsToRGBA 共享实现），
 * 由 __tests__/lutBuilder.test.ts 的黄金一致性测试保证与 CPU 路径逐像素一致。
 */

import type {
  ColormapType,
  ProcessingAlgorithmProfile,
  StretchParams,
  StretchType,
  ViewerCurvePreset,
} from "../../fits/types";
import { createToneScalar } from "../../converter/stretchAlgorithms";
import { getColormapLUT, LUT_SIZE } from "../../converter/colormaps";

export const GPU_LUT_SIZE = 4096;

export interface GpuToneParams {
  /** 数据纹理归一化域下界（即像素原始值域最小值） */
  rawMin: number;
  /** 数据纹理归一化域上界 */
  rawMax: number;
  /** 已解析的黑点（原始像素值单位，见 resolveBlackWhitePoints） */
  bp: number;
  /** 已解析的白点 */
  wp: number;
  stretch: StretchType;
  stretchParams?: StretchParams;
  gamma?: number;
  outputBlack?: number;
  outputWhite?: number;
  brightness?: number;
  contrast?: number;
  mtfMidtone?: number;
  curvePreset?: ViewerCurvePreset;
}

export interface LuminanceLutParams extends GpuToneParams {
  colormap: ColormapType;
  profile?: ProcessingAlgorithmProfile;
}

function isSpanDegenerate(bp: number, wp: number): boolean {
  const span = wp - bp;
  return !Number.isFinite(span) || Math.abs(span) < 1e-12;
}

/**
 * 亮度模式 LUT：rawNorm → 最终 RGBA 颜色（含 colormap）。
 * 退化情形（值域为空 / bp-wp 跨度塌缩）输出 colormap 中点色，
 * 与 fitsToRGBA 的退化路径一致。
 */
export function buildLuminanceLut(params: LuminanceLutParams): Uint8Array {
  const out = new Uint8Array(GPU_LUT_SIZE * 4);
  const colormapLut = getColormapLUT(params.colormap, params.profile ?? "standard");
  const lutMax = LUT_SIZE - 1;
  const range = params.rawMax - params.rawMin;

  if (range === 0 || isSpanDegenerate(params.bp, params.wp)) {
    const mid = Math.floor(lutMax / 2) * 3;
    for (let j = 0; j < GPU_LUT_SIZE; j++) {
      const off = j * 4;
      out[off] = colormapLut[mid];
      out[off + 1] = colormapLut[mid + 1];
      out[off + 2] = colormapLut[mid + 2];
      out[off + 3] = 255;
    }
    return out;
  }

  const toneScalar = createToneScalar(params);
  const step = range / (GPU_LUT_SIZE - 1);

  for (let j = 0; j < GPU_LUT_SIZE; j++) {
    // fround 模拟 Float32 像素存储，使 LUT 采样点与 CPU 路径完全一致。
    const raw = Math.fround(params.rawMin + j * step);
    const v = toneScalar(raw);
    const idx = Math.round(v * lutMax) * 3;
    const off = j * 4;
    out[off] = colormapLut[idx];
    out[off + 1] = colormapLut[idx + 1];
    out[off + 2] = colormapLut[idx + 2];
    out[off + 3] = 255;
  }

  return out;
}

/**
 * True-color 模式传递 LUT：rawNorm → 灰度传递值（R=G=B），无 colormap。
 * shader 对 R/G/B 三通道分别采样本 LUT。
 * 退化跨度回退为 span=1（与 renderTrueColorFromRgbChannels 的 safeSpan 一致）。
 */
export function buildTransferLut(params: GpuToneParams): Uint8Array {
  const out = new Uint8Array(GPU_LUT_SIZE * 4);
  const range = params.rawMax - params.rawMin;
  const degenerate = isSpanDegenerate(params.bp, params.wp);

  const toneScalar = createToneScalar({
    ...params,
    // renderTrueColorFromRgbChannels 在跨度退化时使用 safeSpan = 1。
    wp: degenerate ? params.bp + 1 : params.wp,
  });
  const step = (GPU_LUT_SIZE > 1 ? range / (GPU_LUT_SIZE - 1) : 0) || 0;

  for (let j = 0; j < GPU_LUT_SIZE; j++) {
    const raw = Math.fround(params.rawMin + j * step);
    const v = toneScalar(raw);
    const byte = Math.round(Math.max(0, Math.min(1, v)) * 255);
    const off = j * 4;
    out[off] = byte;
    out[off + 1] = byte;
    out[off + 2] = byte;
    out[off + 3] = 255;
  }

  return out;
}
