/**
 * Float32 像素 → RGBA_F16 GPU 纹理打包
 *
 * 每张图加载时一次性把像素按 [rawMin, rawMax] 归一化到 [0,1] 并编码为
 * 半精度（IEEE 754 binary16），上传为 RGBA_F16 SkImage 后即可在所有
 * 滑块变化间复用 —— bp/wp/stretch 等都在 LUT（lutBuilder.ts）里处理。
 *
 * 亮度模式：归一化值写入 R 通道（G=B=0，A=1）。
 * True-color 模式：R/G/B 各通道归一化值写入对应通道（A=1）。
 * 非有限值（NaN/Inf）映射为 0，与 CPU 路径对 NaN 输出黑色的行为近似。
 */

import type { ViewerRgbChannels } from "../renderMode";

/**
 * GPU 数据纹理最长边上限。RGBA_F16 为 8 字节/像素，
 * 4096² ≈ 134MB，给超大图（如全画幅冷冻相机单帧）封顶 GPU 显存。
 * 屏幕显示像素远少于此，降采样纹理对观感无影响；
 * 全精度 Float32 仍保留在 pixelCache 供像素检查/统计/导出。
 */
export const GPU_MAX_TEXTURE_DIM = 4096;

const F16_ONE = 0x3c00;

const scratchF32 = new Float32Array(1);
const scratchU32 = new Uint32Array(scratchF32.buffer);

/** IEEE 754 binary32 → binary16 位模式（round-to-nearest-even 的近似：round-half-up）。 */
export function float32ToFloat16Bits(value: number): number {
  scratchF32[0] = value;
  const x = scratchU32[0];
  const sign = (x >>> 16) & 0x8000;
  const exp = (x >>> 23) & 0xff;
  let mant = x & 0x7fffff;

  if (exp === 0xff) {
    // Inf / NaN
    return sign | 0x7c00 | (mant ? 0x200 : 0);
  }

  let e = exp - 127 + 15;
  if (e >= 0x1f) return sign | 0x7c00; // overflow → ±Inf
  if (e <= 0) {
    // subnormal half
    if (e < -10) return sign; // underflow → ±0
    mant |= 0x800000;
    const shift = 14 - e;
    const rounded = (mant + (1 << (shift - 1))) >> shift;
    return sign | rounded;
  }

  const rounded = mant + 0x1000;
  if (rounded & 0x800000) {
    // mantissa overflow carries into the exponent
    e += 1;
    if (e >= 0x1f) return sign | 0x7c00;
    return sign | (e << 10);
  }
  return sign | (e << 10) | (rounded >> 13);
}

/** binary16 位模式 → number（测试与调试用）。 */
export function float16BitsToFloat32(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1;
  const exp = (bits >> 10) & 0x1f;
  const mant = bits & 0x3ff;
  if (exp === 0) return sign * mant * 2 ** -24;
  if (exp === 0x1f) return mant ? NaN : sign * Infinity;
  return sign * (1 + mant / 1024) * 2 ** (exp - 15);
}

function normalizeValue(value: number, rawMin: number, scale: number): number {
  if (!Number.isFinite(value)) return 0;
  const norm = (value - rawMin) * scale;
  if (norm <= 0) return 0;
  if (norm >= 1) return 1;
  return norm;
}

/**
 * 亮度像素 → RGBA_F16 像素字节（Uint16Array，每像素 4 个半精度分量）。
 * R = (raw - rawMin)/(rawMax - rawMin)，G = B = 0，A = 1。
 */
export function packLuminanceToF16Rgba(
  pixels: Float32Array,
  rawMin: number,
  rawMax: number,
): Uint16Array {
  const range = rawMax - rawMin;
  const scale = Number.isFinite(range) && range > 0 ? 1 / range : 0;
  const out = new Uint16Array(pixels.length * 4);

  for (let i = 0; i < pixels.length; i++) {
    const off = i * 4;
    out[off] = float32ToFloat16Bits(normalizeValue(pixels[i], rawMin, scale));
    out[off + 3] = F16_ONE;
  }
  return out;
}

/**
 * RGB 通道 → RGBA_F16 像素字节。三通道共用同一归一化域
 * （通常为 computeRgbChannelsExtent 的联合值域），A = 1。
 */
export function packRgbChannelsToF16Rgba(
  channels: ViewerRgbChannels,
  rawMin: number,
  rawMax: number,
): Uint16Array {
  const range = rawMax - rawMin;
  const scale = Number.isFinite(range) && range > 0 ? 1 / range : 0;
  const n = Math.min(channels.r.length, channels.g.length, channels.b.length);
  const out = new Uint16Array(n * 4);

  for (let i = 0; i < n; i++) {
    const off = i * 4;
    out[off] = float32ToFloat16Bits(normalizeValue(channels.r[i], rawMin, scale));
    out[off + 1] = float32ToFloat16Bits(normalizeValue(channels.g[i], rawMin, scale));
    out[off + 2] = float32ToFloat16Bits(normalizeValue(channels.b[i], rawMin, scale));
    out[off + 3] = F16_ONE;
  }
  return out;
}

/** 三通道联合值域（忽略非有限值；无有限值时返回 [0, 0]）。 */
export function computeRgbChannelsExtent(channels: ViewerRgbChannels): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const arr of [channels.r, channels.g, channels.b]) {
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (!Number.isFinite(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 0];
  return [min, max];
}
