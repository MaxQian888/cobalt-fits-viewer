import {
  float16BitsToFloat32,
  float32ToFloat16Bits,
  packLuminanceToF16Rgba,
  packRgbChannelsToF16Rgba,
  computeRgbChannelsExtent,
} from "../floatTexture";

describe("float32ToFloat16Bits", () => {
  it("encodes exact half-precision values losslessly", () => {
    const exact = [0, 1, 0.5, 0.25, 0.75, -1, 2, 1024, 0.0009765625];
    for (const v of exact) {
      expect(float16BitsToFloat32(float32ToFloat16Bits(v))).toBe(v);
    }
  });

  it("round-trips [0,1] values within half-precision tolerance", () => {
    for (let i = 0; i <= 1000; i++) {
      const v = i / 1000;
      const decoded = float16BitsToFloat32(float32ToFloat16Bits(v));
      // Half precision has 11 significand bits → relative error ≤ 2^-11.
      expect(Math.abs(decoded - v)).toBeLessThanOrEqual(Math.max(v, 1) * 2 ** -11);
    }
  });

  it("handles special values", () => {
    expect(float32ToFloat16Bits(Infinity)).toBe(0x7c00);
    expect(float32ToFloat16Bits(-Infinity)).toBe(0xfc00);
    expect(float16BitsToFloat32(float32ToFloat16Bits(NaN))).toBeNaN();
    expect(float32ToFloat16Bits(65504)).toBe(0x7bff); // max finite half
    expect(float32ToFloat16Bits(100000)).toBe(0x7c00); // overflow → +Inf
    expect(float16BitsToFloat32(float32ToFloat16Bits(2 ** -20))).toBeCloseTo(2 ** -20, 10);
  });
});

describe("packLuminanceToF16Rgba", () => {
  it("normalizes pixels into the R channel with opaque alpha", () => {
    const pixels = new Float32Array([0, 50, 100]);
    const out = packLuminanceToF16Rgba(pixels, 0, 100);

    expect(out.length).toBe(3 * 4);
    expect(float16BitsToFloat32(out[0])).toBe(0);
    expect(float16BitsToFloat32(out[4])).toBeCloseTo(0.5, 3);
    expect(float16BitsToFloat32(out[8])).toBe(1);
    // G/B zero, A = 1.0 half
    for (let i = 0; i < 3; i++) {
      expect(out[i * 4 + 1]).toBe(0);
      expect(out[i * 4 + 2]).toBe(0);
      expect(out[i * 4 + 3]).toBe(0x3c00);
    }
  });

  it("clamps out-of-domain values and maps non-finite values to 0", () => {
    const pixels = new Float32Array([-10, 200, NaN, Infinity]);
    const out = packLuminanceToF16Rgba(pixels, 0, 100);

    expect(float16BitsToFloat32(out[0])).toBe(0);
    expect(float16BitsToFloat32(out[4])).toBe(1);
    expect(float16BitsToFloat32(out[8])).toBe(0);
    expect(float16BitsToFloat32(out[12])).toBe(0);
  });

  it("maps everything to 0 when the domain is empty", () => {
    const pixels = new Float32Array([42, 42]);
    const out = packLuminanceToF16Rgba(pixels, 42, 42);
    expect(float16BitsToFloat32(out[0])).toBe(0);
    expect(float16BitsToFloat32(out[4])).toBe(0);
  });
});

describe("packRgbChannelsToF16Rgba", () => {
  it("normalizes each channel into R/G/B with opaque alpha", () => {
    const channels = {
      r: new Float32Array([0, 100]),
      g: new Float32Array([50, 0]),
      b: new Float32Array([100, 25]),
    };
    const out = packRgbChannelsToF16Rgba(channels, 0, 100);

    expect(out.length).toBe(2 * 4);
    expect(float16BitsToFloat32(out[0])).toBe(0);
    expect(float16BitsToFloat32(out[1])).toBeCloseTo(0.5, 3);
    expect(float16BitsToFloat32(out[2])).toBe(1);
    expect(out[3]).toBe(0x3c00);
    expect(float16BitsToFloat32(out[4])).toBe(1);
    expect(float16BitsToFloat32(out[5])).toBe(0);
    expect(float16BitsToFloat32(out[6])).toBeCloseTo(0.25, 3);
  });
});

describe("computeRgbChannelsExtent", () => {
  it("returns the union extent across all channels, ignoring non-finite values", () => {
    const channels = {
      r: new Float32Array([5, NaN, 10]),
      g: new Float32Array([-3, 4, Infinity]),
      b: new Float32Array([0, 1, 2]),
    };
    expect(computeRgbChannelsExtent(channels)).toEqual([-3, 10]);
  });

  it("returns [0,0] when no finite values exist", () => {
    const channels = {
      r: new Float32Array([NaN]),
      g: new Float32Array([Infinity]),
      b: new Float32Array([-Infinity]),
    };
    expect(computeRgbChannelsExtent(channels)).toEqual([0, 0]);
  });
});
