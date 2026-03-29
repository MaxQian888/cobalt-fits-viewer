import {
  renderTrueColorFromRgbChannels,
  renderTrueColorFromRgbChannelsChunked,
  rgbChannelsToLuminance,
} from "../rendering";

describe("viewer rendering helpers", () => {
  it("derives deterministic luminance from RGB channels (Rec.709)", () => {
    const channels = {
      r: new Float32Array([1]),
      g: new Float32Array([0]),
      b: new Float32Array([0]),
    };
    const luma = rgbChannelsToLuminance(channels, 1, 1);
    expect(luma.length).toBe(1);
    expect(luma[0]).toBeCloseTo(0.2126, 6);
  });

  it("renders raster true-color as identity by default (stretch ignored)", () => {
    const channels = {
      r: new Float32Array([1, 0]),
      g: new Float32Array([0, 1]),
      b: new Float32Array([0, 0]),
    };
    const rgba = renderTrueColorFromRgbChannels({
      channels,
      width: 2,
      height: 1,
      sourceType: "raster",
      stretch: "asinh",
      blackPoint: 0,
      whitePoint: 1,
      gamma: 1,
      outputBlack: 0,
      outputWhite: 1,
      brightness: 0,
      contrast: 1,
      mtfMidtone: 0.5,
      curvePreset: "linear",
    });

    expect(Array.from(rgba)).toEqual([
      255,
      0,
      0,
      255, // red
      0,
      255,
      0,
      255, // green
    ]);
  });

  it("chunked true-color rendering matches sync output for small inputs", async () => {
    const channels = {
      r: new Float32Array([0, 1]),
      g: new Float32Array([0, 1]),
      b: new Float32Array([0, 1]),
    };
    const sync = renderTrueColorFromRgbChannels({
      channels,
      width: 2,
      height: 1,
      sourceType: "fits",
      stretch: "linear",
      blackPoint: 0,
      whitePoint: 1,
      gamma: 1,
      outputBlack: 0,
      outputWhite: 1,
      brightness: 0,
      contrast: 1,
      mtfMidtone: 0.5,
      curvePreset: "linear",
    });
    const chunked = await renderTrueColorFromRgbChannelsChunked(
      {
        channels,
        width: 2,
        height: 1,
        sourceType: "fits",
        stretch: "linear",
        blackPoint: 0,
        whitePoint: 1,
        gamma: 1,
        outputBlack: 0,
        outputWhite: 1,
        brightness: 0,
        contrast: 1,
        mtfMidtone: 0.5,
        curvePreset: "linear",
      },
      undefined,
    );

    expect(Array.from(chunked)).toEqual(Array.from(sync));
  });
});
