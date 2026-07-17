import { act, renderHook } from "@testing-library/react-native";
import { useImageProcessing } from "../useImageProcessing";
import { flushPromises } from "../../__test-helpers__/testUtils";

jest.mock("../../../lib/viewer/rendering", () => ({
  renderTrueColorFromRgbChannels: jest.fn(() => new Uint8ClampedArray([1, 2, 3, 255])),
  downsampleRgbChannels: jest.fn(() => ({
    channels: {
      r: new Float32Array([0]),
      g: new Float32Array([0]),
      b: new Float32Array([0]),
    },
    width: 1,
    height: 1,
  })),
  renderTrueColorFromRgbChannelsChunked: jest.fn(async () => new Uint8ClampedArray([5, 6, 7, 255])),
  rgbChannelsToLuminance: jest.fn(() => new Float32Array([0])),
  shouldUseChunkedRgbRender: jest.fn(() => false),
}));

const renderingLib = jest.requireMock("../../../lib/viewer/rendering") as {
  renderTrueColorFromRgbChannels: jest.Mock;
  renderTrueColorFromRgbChannelsChunked: jest.Mock;
  downsampleRgbChannels: jest.Mock;
  shouldUseChunkedRgbRender: jest.Mock;
};

describe("useImageProcessing (render modes)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders true-color via rgb compositing helper (sync path)", () => {
    const { result } = renderHook(() => useImageProcessing());

    act(() => {
      result.current.processImageSource({
        renderMode: "true-color",
        sourceType: "raster",
        pixels: null,
        rgbChannels: {
          r: new Float32Array([1]),
          g: new Float32Array([0]),
          b: new Float32Array([0]),
        },
        width: 1,
        height: 1,
        stretch: "asinh",
        colormap: "grayscale",
      });
    });

    expect(renderingLib.renderTrueColorFromRgbChannels).toHaveBeenCalledTimes(1);
    expect(result.current.rgbaData).toEqual(new Uint8ClampedArray([1, 2, 3, 255]));
  });

  it("uses preview-first true-color path on large inputs", async () => {
    renderingLib.shouldUseChunkedRgbRender.mockReturnValue(true);
    const { result } = renderHook(() => useImageProcessing());

    act(() => {
      result.current.processImagePreviewSource({
        renderMode: "true-color",
        sourceType: "fits",
        pixels: null,
        rgbChannels: {
          r: new Float32Array([0]),
          g: new Float32Array([0]),
          b: new Float32Array([0]),
        },
        width: 3000,
        height: 3000,
        stretch: "linear",
        colormap: "grayscale",
      });
    });

    // Preview is applied immediately (cached downsample + direct render)
    expect(renderingLib.downsampleRgbChannels).toHaveBeenCalledTimes(1);
    expect(renderingLib.renderTrueColorFromRgbChannels).toHaveBeenCalledTimes(1);
    expect(result.current.displayWidth).toBe(1);
    expect(result.current.displayHeight).toBe(1);

    await flushPromises();

    // Full chunked render completes
    expect(renderingLib.renderTrueColorFromRgbChannelsChunked).toHaveBeenCalledTimes(1);
    expect(result.current.rgbaData).toEqual(new Uint8ClampedArray([5, 6, 7, 255]));
  });
});
