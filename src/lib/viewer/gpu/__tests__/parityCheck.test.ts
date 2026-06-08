import { comparePixels, verifyGpuLuminanceParity } from "../parityCheck";
import { resetGpuShaderCacheForTests } from "../shaders";

describe("comparePixels", () => {
  it("reports zero diff for identical buffers", () => {
    const a = new Uint8Array([10, 20, 30, 255, 40, 50, 60, 255]);
    const b = new Uint8Array([10, 20, 30, 255, 40, 50, 60, 255]);
    const diff = comparePixels(a, b, 2);
    expect(diff.maxDelta).toBe(0);
    expect(diff.meanDelta).toBe(0);
    expect(diff.mismatchCount).toBe(0);
    expect(diff.sampleCount).toBe(2);
  });

  it("ignores the alpha channel", () => {
    const a = new Uint8Array([10, 20, 30, 0]);
    const b = new Uint8Array([10, 20, 30, 255]);
    const diff = comparePixels(a, b, 0);
    expect(diff.maxDelta).toBe(0);
    expect(diff.mismatchCount).toBe(0);
  });

  it("computes max/mean delta and counts pixels exceeding the threshold", () => {
    // pixel 0: deltas 1,0,0 -> within threshold 2; pixel 1: delta 10 on R -> mismatch
    const a = new Uint8Array([10, 20, 30, 255, 100, 50, 60, 255]);
    const b = new Uint8Array([11, 20, 30, 255, 110, 50, 60, 255]);
    const diff = comparePixels(a, b, 2);
    expect(diff.maxDelta).toBe(10);
    expect(diff.mismatchCount).toBe(1);
    // sum of |deltas| over RGB = 1 + 10 = 11, over 2 pixels * 3 channels
    expect(diff.meanDelta).toBeCloseTo(11 / 6, 5);
    expect(diff.sampleCount).toBe(2);
  });

  it("compares only the overlapping length when buffers differ in size", () => {
    const a = new Uint8Array([5, 5, 5, 255, 9, 9, 9, 255]);
    const b = new Uint8Array([5, 5, 5, 255]);
    const diff = comparePixels(a, b, 0);
    expect(diff.sampleCount).toBe(1);
    expect(diff.maxDelta).toBe(0);
  });
});

describe("verifyGpuLuminanceParity", () => {
  beforeEach(() => {
    resetGpuShaderCacheForTests();
  });

  it("degrades gracefully when the GPU shader cannot compile (no GPU env)", () => {
    // jest mocks Skia.RuntimeEffect.Make to return null, so the effect is
    // unavailable and the offscreen render is skipped without throwing.
    const report = verifyGpuLuminanceParity({
      pixels: new Float32Array([0, 1, 2, 3]),
      width: 2,
      height: 2,
      stretch: "linear",
      colormap: "grayscale",
    });
    expect(report.ok).toBe(false);
    expect(report.reason).toBe("effect-unavailable");
    expect(report.sampleCount).toBe(0);
  });
});
