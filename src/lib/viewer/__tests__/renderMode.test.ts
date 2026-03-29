import {
  clampViewerRenderMode,
  getDefaultViewerRenderMode,
  getSupportedViewerRenderModes,
} from "../renderMode";

describe("viewer render mode helpers", () => {
  const makeChannels = () => ({
    r: new Float32Array([0]),
    g: new Float32Array([0]),
    b: new Float32Array([0]),
  });

  it("returns only scientific-luminance when no RGB data is available", () => {
    expect(getSupportedViewerRenderModes({ rgbChannels: null, rgba: null })).toEqual([
      "scientific-luminance",
    ]);
  });

  it("returns both modes when RGB channels exist", () => {
    expect(getSupportedViewerRenderModes({ rgbChannels: makeChannels() })).toEqual([
      "scientific-luminance",
      "true-color",
    ]);
  });

  it("defaults raster sources to true-color when RGB is available", () => {
    expect(getDefaultViewerRenderMode({ sourceType: "raster", rgbChannels: makeChannels() })).toBe(
      "true-color",
    );
  });

  it("defaults mono scientific sources to scientific-luminance", () => {
    expect(getDefaultViewerRenderMode({ sourceType: "fits", rgbChannels: null })).toBe(
      "scientific-luminance",
    );
  });

  it("defaults scientific RGB cubes to true-color when channels are present", () => {
    expect(getDefaultViewerRenderMode({ sourceType: "fits", rgbChannels: makeChannels() })).toBe(
      "true-color",
    );
  });

  it("clamps unsupported preferred mode to a supported default", () => {
    expect(clampViewerRenderMode("true-color", { sourceType: "fits", rgbChannels: null })).toBe(
      "scientific-luminance",
    );
  });

  it("keeps preferred mode when it is supported", () => {
    expect(
      clampViewerRenderMode("scientific-luminance", {
        sourceType: "raster",
        rgbChannels: makeChannels(),
      }),
    ).toBe("scientific-luminance");
  });
});
