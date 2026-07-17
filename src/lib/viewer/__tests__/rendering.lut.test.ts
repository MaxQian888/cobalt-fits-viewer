/**
 * LUT 快速路径回归测试：大图（≥ 262144 像素）走烘焙 LUT 查表，
 * 输出必须与小图精确路径逐像素一致（量化容差 ±1/255）。
 * 通过"值序列平铺成大图"的方式让两条路径处理相同的值集合。
 */

import { fitsToRGBA } from "../../converter/formatConverter";
import { renderTrueColorFromRgbChannels } from "../rendering";
import type { StretchType, ViewerCurvePreset } from "../../fits/types";

const SMALL_N = 4096; // 精确路径
const LARGE_N = 262_144; // LUT 快速路径阈值（512²）

/** 覆盖满值域的 Float32 渐变值序列。 */
function makeValues(rawMin: number, rawMax: number): Float32Array {
  const values = new Float32Array(SMALL_N);
  const range = rawMax - rawMin;
  for (let i = 0; i < SMALL_N; i++) {
    values[i] = Math.fround(rawMin + (i / (SMALL_N - 1)) * range);
  }
  return values;
}

/** 把值序列平铺到大图（值集合与 extent 与小图完全一致）。 */
function tileValues(values: Float32Array, n: number): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = values[i % values.length];
  return out;
}

interface ToneCase {
  stretch: StretchType;
  blackPoint?: number;
  whitePoint?: number;
  gamma?: number;
  outputBlack?: number;
  outputWhite?: number;
  brightness?: number;
  contrast?: number;
  mtfMidtone?: number;
  curvePreset?: ViewerCurvePreset;
}

const TONE_CASES: Array<[string, ToneCase]> = [
  ["linear defaults", { stretch: "linear" }],
  ["asinh", { stretch: "asinh" }],
  ["sqrt + gamma", { stretch: "sqrt", gamma: 2.2 }],
  [
    "everything combined",
    {
      stretch: "asinh",
      blackPoint: 0.05,
      whitePoint: 0.95,
      gamma: 1.8,
      outputBlack: 0.02,
      outputWhite: 0.98,
      brightness: 0.05,
      contrast: 1.1,
      mtfMidtone: 0.4,
      curvePreset: "highContrast",
    },
  ],
];

describe("fitsToRGBA LUT fast path parity", () => {
  const RAW_MIN = -52.5;
  const RAW_MAX = 12873.25;

  for (const [name, tone] of TONE_CASES) {
    it(`large-image LUT output matches exact path within ±1: ${name}`, () => {
      const values = makeValues(RAW_MIN, RAW_MAX);
      const large = tileValues(values, LARGE_N);
      const options = {
        stretch: tone.stretch,
        colormap: "viridis" as const,
        blackPoint: tone.blackPoint ?? 0,
        whitePoint: tone.whitePoint ?? 1,
        gamma: tone.gamma ?? 1,
        outputBlack: tone.outputBlack,
        outputWhite: tone.outputWhite,
        brightness: tone.brightness,
        contrast: tone.contrast,
        mtfMidtone: tone.mtfMidtone,
        curvePreset: tone.curvePreset,
      };

      const exact = fitsToRGBA(values, SMALL_N, 1, options);
      const lut = fitsToRGBA(large, 512, 512, options);

      let maxDiff = 0;
      for (let i = 0; i < LARGE_N; i++) {
        const src = (i % SMALL_N) * 4;
        const off = i * 4;
        for (let c = 0; c < 3; c++) {
          maxDiff = Math.max(maxDiff, Math.abs(lut[off + c] - exact[src + c]));
        }
        if (lut[off + 3] !== 255) throw new Error(`alpha mismatch at ${i}`);
      }
      expect(maxDiff).toBeLessThanOrEqual(1);
    });
  }

  it("renders NaN pixels as opaque black on the LUT path", () => {
    const values = makeValues(0, 1000);
    const large = tileValues(values, LARGE_N);
    large[7] = NaN;
    large[LARGE_N - 1] = NaN;

    const rgba = fitsToRGBA(large, 512, 512, {
      stretch: "linear",
      colormap: "viridis",
      blackPoint: 0,
      whitePoint: 1,
      gamma: 1,
      // NaN 不参与 extent；与真实调用一致，显式给出值域
      precomputedExtent: [0, 1000],
    });

    for (const i of [7, LARGE_N - 1]) {
      expect(rgba[i * 4]).toBe(0);
      expect(rgba[i * 4 + 1]).toBe(0);
      expect(rgba[i * 4 + 2]).toBe(0);
      expect(rgba[i * 4 + 3]).toBe(255);
    }
  });
});

describe("renderTrueColorFromRgbChannels LUT fast path parity", () => {
  for (const [name, tone] of TONE_CASES) {
    it(`large-image LUT output matches exact path within ±1: ${name}`, () => {
      const values = makeValues(10, 50000);
      const largeRamp = tileValues(values, LARGE_N);
      const smallChannels = { r: values, g: values, b: values };
      const largeChannels = { r: largeRamp, g: largeRamp, b: largeRamp };

      const toneOptions = {
        sourceType: "fits" as const,
        stretch: tone.stretch,
        blackPoint: tone.blackPoint ?? 0,
        whitePoint: tone.whitePoint ?? 1,
        gamma: tone.gamma,
        outputBlack: tone.outputBlack,
        outputWhite: tone.outputWhite,
        brightness: tone.brightness,
        contrast: tone.contrast,
        mtfMidtone: tone.mtfMidtone,
        curvePreset: tone.curvePreset,
      };

      const exact = renderTrueColorFromRgbChannels({
        channels: smallChannels,
        width: SMALL_N,
        height: 1,
        ...toneOptions,
      });
      const lut = renderTrueColorFromRgbChannels({
        channels: largeChannels,
        width: 512,
        height: 512,
        ...toneOptions,
      });

      let maxDiff = 0;
      for (let i = 0; i < LARGE_N; i++) {
        const src = (i % SMALL_N) * 4;
        const off = i * 4;
        for (let c = 0; c < 3; c++) {
          maxDiff = Math.max(maxDiff, Math.abs(lut[off + c] - exact[src + c]));
        }
      }
      expect(maxDiff).toBeLessThanOrEqual(1);
    });
  }
});
