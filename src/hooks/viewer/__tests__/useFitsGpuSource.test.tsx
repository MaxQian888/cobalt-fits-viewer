import { renderHook } from "@testing-library/react-native";
import { Skia, ColorType } from "@shopify/react-native-skia";
import { useFitsGpuSource } from "../useFitsGpuSource";
import { useToneLutImage } from "../useToneLutImage";
import { float16BitsToFloat32 } from "../../../lib/viewer/gpu/floatTexture";
import { GPU_LUT_SIZE } from "../../../lib/viewer/gpu/lutBuilder";

const mockMakeImage = Skia.Image.MakeImage as jest.Mock;
const mockFromBytes = Skia.Data.fromBytes as jest.Mock;

describe("useFitsGpuSource", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFromBytes.mockImplementation((bytes: Uint8Array) => ({ bytes }));
    mockMakeImage.mockReturnValue({ __skImage: true });
  });

  it("packs luminance pixels into an RGBA_F16 image with the pixel extent as domain", () => {
    const pixels = new Float32Array([0, 50, 100]);
    const { result } = renderHook(() =>
      useFitsGpuSource({
        enabled: true,
        mode: "luminance",
        pixels,
        rgbChannels: null,
        width: 3,
        height: 1,
      }),
    );

    expect(result.current).not.toBeNull();
    expect(result.current?.rawMin).toBe(0);
    expect(result.current?.rawMax).toBe(100);

    const [info, , bytesPerRow] = mockMakeImage.mock.calls[0];
    expect(info.colorType).toBe(ColorType.RGBA_F16);
    expect(info.width).toBe(3);
    expect(info.height).toBe(1);
    expect(bytesPerRow).toBe(3 * 8);

    const packedBytes = mockFromBytes.mock.calls[0][0] as Uint8Array;
    expect(packedBytes.byteLength).toBe(3 * 8);
    const halves = new Uint16Array(
      packedBytes.buffer,
      packedBytes.byteOffset,
      packedBytes.byteLength / 2,
    );
    expect(float16BitsToFloat32(halves[0])).toBe(0);
    expect(float16BitsToFloat32(halves[4])).toBeCloseTo(0.5, 3);
    expect(float16BitsToFloat32(halves[8])).toBe(1);
  });

  it("returns null when disabled, when data is missing, or when MakeImage fails", () => {
    const pixels = new Float32Array([1, 2]);

    const disabled = renderHook(() =>
      useFitsGpuSource({
        enabled: false,
        mode: "luminance",
        pixels,
        rgbChannels: null,
        width: 2,
        height: 1,
      }),
    );
    expect(disabled.result.current).toBeNull();

    const missing = renderHook(() =>
      useFitsGpuSource({
        enabled: true,
        mode: "luminance",
        pixels: null,
        rgbChannels: null,
        width: 2,
        height: 1,
      }),
    );
    expect(missing.result.current).toBeNull();

    mockMakeImage.mockReturnValue(null);
    const failed = renderHook(() =>
      useFitsGpuSource({
        enabled: true,
        mode: "luminance",
        pixels,
        rgbChannels: null,
        width: 2,
        height: 1,
      }),
    );
    expect(failed.result.current).toBeNull();
  });

  it("memoizes the image by pixel identity across rerenders", () => {
    const pixels = new Float32Array([1, 2]);
    const { rerender } = renderHook(
      (props: { pixels: Float32Array }) =>
        useFitsGpuSource({
          enabled: true,
          mode: "luminance",
          pixels: props.pixels,
          rgbChannels: null,
          width: 2,
          height: 1,
        }),
      { initialProps: { pixels } },
    );

    expect(mockMakeImage).toHaveBeenCalledTimes(1);
    rerender({ pixels });
    expect(mockMakeImage).toHaveBeenCalledTimes(1);
    rerender({ pixels: new Float32Array([3, 4]) });
    expect(mockMakeImage).toHaveBeenCalledTimes(2);
  });

  it("downsamples luminance textures that exceed the GPU max dimension", () => {
    const width = 5000;
    const height = 1;
    const pixels = new Float32Array(width * height);
    for (let i = 0; i < pixels.length; i++) pixels[i] = i;

    renderHook(() =>
      useFitsGpuSource({
        enabled: true,
        mode: "luminance",
        pixels,
        rgbChannels: null,
        width,
        height,
      }),
    );

    const [info] = mockMakeImage.mock.calls[0];
    // Longest side capped at 4096; full-res Float32 stays untouched in pixelCache.
    expect(info.width).toBe(4096);
    expect(info.height).toBe(1);
  });

  it("packs true-color channels into RGB with a union extent", () => {
    const rgbChannels = {
      r: new Float32Array([0, 100]),
      g: new Float32Array([50, 0]),
      b: new Float32Array([100, 25]),
    };
    const { result } = renderHook(() =>
      useFitsGpuSource({
        enabled: true,
        mode: "true-color",
        pixels: null,
        rgbChannels,
        width: 2,
        height: 1,
      }),
    );

    expect(result.current?.rawMin).toBe(0);
    expect(result.current?.rawMax).toBe(100);
    const packedBytes = mockFromBytes.mock.calls[0][0] as Uint8Array;
    const halves = new Uint16Array(
      packedBytes.buffer,
      packedBytes.byteOffset,
      packedBytes.byteLength / 2,
    );
    // pixel 0: r=0, g=0.5, b=1
    expect(float16BitsToFloat32(halves[0])).toBe(0);
    expect(float16BitsToFloat32(halves[1])).toBeCloseTo(0.5, 3);
    expect(float16BitsToFloat32(halves[2])).toBe(1);
  });
});

describe("useToneLutImage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFromBytes.mockImplementation((bytes: Uint8Array) => ({ bytes }));
    mockMakeImage.mockReturnValue({ __skImage: true });
  });

  function makeSource() {
    return { dataImage: { __skImage: true }, rawMin: 0, rawMax: 100, width: 4, height: 1 };
  }

  it("builds a GPU_LUT_SIZE x 1 RGBA_8888 LUT image", () => {
    const pixels = new Float32Array([0, 25, 75, 100]);
    const { result } = renderHook(() =>
      useToneLutImage({
        enabled: true,
        mode: "luminance",
        source: makeSource() as never,
        pixels,
        rgbChannels: null,
        width: 4,
        height: 1,
        stretch: "linear",
        colormap: "grayscale",
      }),
    );

    expect(result.current).not.toBeNull();
    const [info, , bytesPerRow] = mockMakeImage.mock.calls[0];
    expect(info.width).toBe(GPU_LUT_SIZE);
    expect(info.height).toBe(1);
    expect(bytesPerRow).toBe(GPU_LUT_SIZE * 4);

    const lutBytes = mockFromBytes.mock.calls[0][0] as Uint8Array;
    expect(lutBytes.length).toBe(GPU_LUT_SIZE * 4);
    // linear grayscale: first entry black, last entry white, opaque alpha
    expect(lutBytes[0]).toBe(0);
    expect(lutBytes[(GPU_LUT_SIZE - 1) * 4]).toBe(255);
    expect(lutBytes[3]).toBe(255);
  });

  it("rebuilds the LUT when tone params change but not when unrelated rerenders happen", () => {
    const pixels = new Float32Array([0, 100]);
    const source = makeSource() as never;
    const { rerender } = renderHook(
      (props: { gamma: number }) =>
        useToneLutImage({
          enabled: true,
          mode: "luminance",
          source,
          pixels,
          rgbChannels: null,
          width: 2,
          height: 1,
          stretch: "linear",
          colormap: "grayscale",
          gamma: props.gamma,
        }),
      { initialProps: { gamma: 1 } },
    );

    expect(mockMakeImage).toHaveBeenCalledTimes(1);
    rerender({ gamma: 1 });
    expect(mockMakeImage).toHaveBeenCalledTimes(1);
    rerender({ gamma: 2.2 });
    expect(mockMakeImage).toHaveBeenCalledTimes(2);
  });

  it("returns null when disabled or source missing", () => {
    const pixels = new Float32Array([0, 100]);
    const { result } = renderHook(() =>
      useToneLutImage({
        enabled: true,
        mode: "luminance",
        source: null,
        pixels,
        rgbChannels: null,
        width: 2,
        height: 1,
        stretch: "linear",
        colormap: "grayscale",
      }),
    );
    expect(result.current).toBeNull();
  });
});
