/**
 * Golden parity tests: the GPU LUT must reproduce the JS render paths exactly.
 * Pixels are placed exactly at LUT sample positions so both paths compute the
 * same tone value; any drift between lutBuilder and fitsToRGBA /
 * renderTrueColorFromRgbChannels fails these tests.
 */

import { buildLuminanceLut, buildTransferLut, GPU_LUT_SIZE } from "../lutBuilder";
import { fitsToRGBA } from "../../../converter/formatConverter";
import { renderTrueColorFromRgbChannels } from "../../rendering";
import { getExtent, resolveBlackWhitePoints } from "../../../converter/stretchAlgorithms";
import type { StretchType, ViewerCurvePreset } from "../../../fits/types";

/** Ramp whose values sit exactly at the GPU LUT sample positions (Float32). */
function makeRamp(rawMin: number, rawMax: number): Float32Array {
  const ramp = new Float32Array(GPU_LUT_SIZE);
  const range = rawMax - rawMin;
  for (let j = 0; j < GPU_LUT_SIZE; j++) {
    ramp[j] = Math.fround(rawMin + (j / (GPU_LUT_SIZE - 1)) * range);
  }
  return ramp;
}

/** Replicates rendering.ts computeLuminanceExtent for r=g=b channels. */
function lumExtent(channels: { r: Float32Array; g: Float32Array; b: Float32Array }, n: number) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = channels.r[i] * 0.2126 + channels.g[i] * 0.7152 + channels.b[i] * 0.0722;
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 0] as const;
  return [min, max] as const;
}

/** Replicates rendering.ts sampleLuminance. */
function lumSample(
  channels: { r: Float32Array; g: Float32Array; b: Float32Array },
  n: number,
  maxSamples: number,
): Float32Array {
  const safeMax = Math.max(1, Math.floor(maxSamples));
  const stride = Math.max(1, Math.floor(n / safeMax));
  const sampled: number[] = [];
  for (let i = 0; i < n; i += stride) {
    const v = channels.r[i] * 0.2126 + channels.g[i] * 0.7152 + channels.b[i] * 0.0722;
    if (Number.isFinite(v)) sampled.push(v);
    if (sampled.length >= safeMax) break;
  }
  return new Float32Array(sampled);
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
  ["sqrt", { stretch: "sqrt" }],
  ["log", { stretch: "log" }],
  ["asinh", { stretch: "asinh" }],
  ["power", { stretch: "power" }],
  ["minmax", { stretch: "minmax" }],
  ["zscale", { stretch: "zscale" }],
  ["percentile", { stretch: "percentile" }],
  ["asinh + custom levels", { stretch: "asinh", blackPoint: 0.1, whitePoint: 0.9 }],
  ["linear + gamma", { stretch: "linear", gamma: 2.2 }],
  ["sqrt + output levels", { stretch: "sqrt", outputBlack: 0.05, outputWhite: 0.95 }],
  ["log + brightness/contrast", { stretch: "log", brightness: 0.1, contrast: 1.3 }],
  ["asinh + mtf", { stretch: "asinh", mtfMidtone: 0.3 }],
  ["linear + sCurve", { stretch: "linear", curvePreset: "sCurve" }],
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

const COLORMAPS = ["grayscale", "heat", "viridis", "jet", "cubehelix"] as const;

describe("buildLuminanceLut golden parity vs fitsToRGBA", () => {
  const RAW_MIN = -52.5;
  const RAW_MAX = 12873.25;

  for (const [name, tone] of TONE_CASES) {
    it(`matches fitsToRGBA exactly: ${name}`, () => {
      const pixels = makeRamp(RAW_MIN, RAW_MAX);
      const [rawMin, rawMax] = getExtent(pixels);
      const { bp, wp } = resolveBlackWhitePoints(
        pixels,
        tone.stretch,
        rawMin,
        rawMax,
        tone.blackPoint ?? 0,
        tone.whitePoint ?? 1,
      );

      const lut = buildLuminanceLut({
        rawMin,
        rawMax,
        bp,
        wp,
        stretch: tone.stretch,
        colormap: "grayscale",
        gamma: tone.gamma,
        outputBlack: tone.outputBlack,
        outputWhite: tone.outputWhite,
        brightness: tone.brightness,
        contrast: tone.contrast,
        mtfMidtone: tone.mtfMidtone,
        curvePreset: tone.curvePreset,
      });

      const expected = fitsToRGBA(pixels, GPU_LUT_SIZE, 1, {
        stretch: tone.stretch,
        colormap: "grayscale",
        blackPoint: tone.blackPoint ?? 0,
        whitePoint: tone.whitePoint ?? 1,
        gamma: tone.gamma ?? 1,
        outputBlack: tone.outputBlack,
        outputWhite: tone.outputWhite,
        brightness: tone.brightness,
        contrast: tone.contrast,
        mtfMidtone: tone.mtfMidtone,
        curvePreset: tone.curvePreset,
      });

      expect(lut.length).toBe(GPU_LUT_SIZE * 4);
      expect(Buffer.from(lut)).toEqual(Buffer.from(expected.buffer, 0, GPU_LUT_SIZE * 4));
    });
  }

  for (const colormap of COLORMAPS) {
    it(`matches fitsToRGBA exactly for colormap ${colormap}`, () => {
      const pixels = makeRamp(0, 65535);
      const [rawMin, rawMax] = getExtent(pixels);
      const { bp, wp } = resolveBlackWhitePoints(pixels, "asinh", rawMin, rawMax, 0, 1);

      const lut = buildLuminanceLut({ rawMin, rawMax, bp, wp, stretch: "asinh", colormap });
      const expected = fitsToRGBA(pixels, GPU_LUT_SIZE, 1, {
        stretch: "asinh",
        colormap,
        blackPoint: 0,
        whitePoint: 1,
        gamma: 1,
      });

      expect(Buffer.from(lut)).toEqual(Buffer.from(expected.buffer, 0, GPU_LUT_SIZE * 4));
    });
  }

  it("fills the LUT with the colormap midpoint when the raw range is empty", () => {
    const pixels = new Float32Array(GPU_LUT_SIZE).fill(42);
    const expected = fitsToRGBA(pixels, GPU_LUT_SIZE, 1, {
      stretch: "linear",
      colormap: "viridis",
      blackPoint: 0,
      whitePoint: 1,
      gamma: 1,
    });

    const lut = buildLuminanceLut({
      rawMin: 42,
      rawMax: 42,
      bp: 42,
      wp: 42,
      stretch: "linear",
      colormap: "viridis",
    });

    expect(Buffer.from(lut)).toEqual(Buffer.from(expected.buffer, 0, GPU_LUT_SIZE * 4));
  });

  it("fills the LUT with the colormap midpoint when bp/wp span collapses", () => {
    // A zero-range input drives fitsToRGBA down its degenerate midpoint path,
    // giving us the expected midpoint color for the heat colormap.
    const expectedFirst = fitsToRGBA(new Float32Array(4).fill(7), 4, 1, {
      stretch: "linear",
      colormap: "heat",
      blackPoint: 0,
      whitePoint: 1,
      gamma: 1,
    });

    const lut = buildLuminanceLut({
      rawMin: 0,
      rawMax: 100,
      bp: 50,
      wp: 50,
      stretch: "linear",
      colormap: "heat",
    });

    // All entries share the midpoint color, matching fitsToRGBA's degenerate-span path.
    for (let j = 0; j < GPU_LUT_SIZE; j++) {
      expect(lut[j * 4]).toBe(expectedFirst[0]);
      expect(lut[j * 4 + 1]).toBe(expectedFirst[1]);
      expect(lut[j * 4 + 2]).toBe(expectedFirst[2]);
      expect(lut[j * 4 + 3]).toBe(255);
    }
  });
});

describe("buildTransferLut golden parity vs renderTrueColorFromRgbChannels", () => {
  const TRUE_COLOR_CASES: Array<[string, ToneCase]> = [
    ["linear defaults", { stretch: "linear" }],
    ["asinh", { stretch: "asinh" }],
    ["log + levels", { stretch: "log", blackPoint: 0.05, whitePoint: 0.95 }],
    ["zscale", { stretch: "zscale" }],
    [
      "combined tone",
      {
        stretch: "sqrt",
        gamma: 1.6,
        brightness: 0.05,
        contrast: 1.2,
        mtfMidtone: 0.35,
        curvePreset: "brighten",
      },
    ],
  ];

  for (const [name, tone] of TRUE_COLOR_CASES) {
    it(`matches renderTrueColorFromRgbChannels exactly: ${name}`, () => {
      const ramp = makeRamp(10, 50000);
      const channels = { r: ramp, g: ramp, b: ramp };
      const n = GPU_LUT_SIZE;

      // Replicate the bp/wp resolution that renderTrueColorFromRgbChannels performs.
      const [rawMin, rawMax] = lumExtent(channels, n);
      const sample = lumSample(channels, n, 50_000);
      const { bp, wp } = resolveBlackWhitePoints(
        sample,
        tone.stretch,
        rawMin,
        rawMax,
        tone.blackPoint ?? 0,
        tone.whitePoint ?? 1,
      );

      // The data texture normalization domain is the channel extent.
      const lut = buildTransferLut({
        rawMin: 10,
        rawMax: 50000,
        bp,
        wp,
        stretch: tone.stretch,
        gamma: tone.gamma,
        outputBlack: tone.outputBlack,
        outputWhite: tone.outputWhite,
        brightness: tone.brightness,
        contrast: tone.contrast,
        mtfMidtone: tone.mtfMidtone,
        curvePreset: tone.curvePreset,
      });

      const expected = renderTrueColorFromRgbChannels({
        channels,
        width: n,
        height: 1,
        sourceType: "fits",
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
      });

      // The texture stores rawNorm for each channel; entry j corresponds to
      // channel value ramp[j]. Since r=g=b, the rendered pixel j must equal the
      // gray transfer LUT entry j. Allow ±1 for float64-vs-float32 luminance
      // rounding at byte boundaries.
      let maxDiff = 0;
      for (let j = 0; j < n; j++) {
        maxDiff = Math.max(maxDiff, Math.abs(lut[j * 4] - expected[j * 4]));
        expect(lut[j * 4 + 1]).toBe(lut[j * 4]);
        expect(lut[j * 4 + 2]).toBe(lut[j * 4]);
        expect(lut[j * 4 + 3]).toBe(255);
      }
      expect(maxDiff).toBeLessThanOrEqual(1);
    });
  }

  it("treats raster sources as already display-ready ([0,1] domain, linear stretch)", () => {
    const ramp = makeRamp(0, 1);
    const channels = { r: ramp, g: ramp, b: ramp };

    const lut = buildTransferLut({
      rawMin: 0,
      rawMax: 1,
      bp: 0.1,
      wp: 0.9,
      stretch: "linear",
    });

    const expected = renderTrueColorFromRgbChannels({
      channels,
      width: GPU_LUT_SIZE,
      height: 1,
      sourceType: "raster",
      stretch: "asinh", // ignored for raster; forced to linear
      blackPoint: 0.1,
      whitePoint: 0.9,
    });

    let maxDiff = 0;
    for (let j = 0; j < GPU_LUT_SIZE; j++) {
      maxDiff = Math.max(maxDiff, Math.abs(lut[j * 4] - expected[j * 4]));
    }
    expect(maxDiff).toBeLessThanOrEqual(1);
  });
});
