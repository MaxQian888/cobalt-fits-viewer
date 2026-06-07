const mockSettings = {
  thumbnailSize: 256,
  thumbnailQuality: 80,
  videoThumbnailTimeMs: 1000,
  defaultStretch: "asinh",
  defaultColormap: "grayscale",
  defaultBlackPoint: 0,
  defaultWhitePoint: 1,
  defaultGamma: 1,
};

const mockFileExists = jest.fn(() => true);
const mockArrayBuffer = jest.fn(async () => new ArrayBuffer(16));
const mockParseImageBuffer = jest.fn();
const mockRenderLuminance = jest.fn();
const mockRenderTrueColor = jest.fn();
const mockSaveThumbnailFromRGBA = jest.fn();
const mockSaveThumbnailFromVideo = jest.fn();
const mockDownsamplePixels = jest.fn();
const mockDownsampleRgbChannels = jest.fn();
const mockLogger = {
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

function loadModule() {
  jest.resetModules();

  jest.doMock("expo-file-system", () => ({
    __esModule: true,
    File: class {
      uri: string;
      constructor(uri: string) {
        this.uri = uri;
      }
      get exists() {
        return mockFileExists();
      }
      arrayBuffer() {
        return mockArrayBuffer();
      }
    },
  }));

  jest.doMock("../../../stores/app/useSettingsStore", () => ({
    useSettingsStore: { getState: () => mockSettings },
  }));

  jest.doMock("../../import/imageParsePipeline", () => ({
    parseImageBuffer: (...args: unknown[]) => mockParseImageBuffer(...args),
  }));

  jest.doMock("../../viewer/rendering", () => ({
    renderScientificLuminanceRgba: (...args: unknown[]) => mockRenderLuminance(...args),
    renderTrueColorFromRgbChannels: (...args: unknown[]) => mockRenderTrueColor(...args),
    downsampleRgbChannels: (...args: unknown[]) => mockDownsampleRgbChannels(...args),
  }));

  jest.doMock("../../converter/formatConverter", () => ({
    downsamplePixels: (...args: unknown[]) => mockDownsamplePixels(...args),
  }));

  jest.doMock("../thumbnailWorkflow", () => ({
    saveThumbnailFromRGBA: (...args: unknown[]) => mockSaveThumbnailFromRGBA(...args),
    saveThumbnailFromVideo: (...args: unknown[]) => mockSaveThumbnailFromVideo(...args),
  }));

  jest.doMock("../../logger", () => {
    const actual = jest.requireActual("../../logger") as typeof import("../../logger");
    return {
      __esModule: true,
      ...actual,
      Logger: { ...actual.Logger, ...mockLogger },
    };
  });

  return require("../thumbnailGenerator") as {
    regenerateFileThumbnail: (
      file: Record<string, unknown>,
      overrides?: Record<string, unknown>,
    ) => Promise<{ fileId: string; uri: string | null; reason?: string }>;
  };
}

function makeFile(overrides: Record<string, unknown> = {}) {
  return {
    id: "f1",
    filename: "test.fits",
    filepath: "file:///fits/test.fits",
    fileSize: 100,
    sourceType: "fits",
    ...overrides,
  };
}

describe("regenerateFileThumbnail", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFileExists.mockReturnValue(true);
    mockArrayBuffer.mockResolvedValue(new ArrayBuffer(16));
  });

  it("downsamples luminance pixels before rendering when source exceeds thumbnail size", async () => {
    const mod = loadModule();
    const srcPixels = new Float32Array(1000 * 800);
    const downPixels = new Float32Array(256 * 205);
    mockParseImageBuffer.mockResolvedValue({
      sourceType: "fits",
      pixels: srcPixels,
      dimensions: { width: 1000, height: 800 },
    });
    mockDownsamplePixels.mockReturnValue({ pixels: downPixels, width: 256, height: 205 });
    mockRenderLuminance.mockReturnValue({ rgbaData: new Uint8ClampedArray(256 * 205 * 4) });
    mockSaveThumbnailFromRGBA.mockReturnValue("/cache/thumbnails/f1.jpg");

    const result = await mod.regenerateFileThumbnail(makeFile());

    expect(mockDownsamplePixels).toHaveBeenCalledWith(srcPixels, 1000, 800, 256);
    expect(mockRenderLuminance).toHaveBeenCalledWith(
      expect.objectContaining({ pixels: downPixels, width: 256, height: 205 }),
    );
    expect(mockSaveThumbnailFromRGBA).toHaveBeenCalledWith(
      "f1",
      expect.anything(),
      256,
      205,
      expect.anything(),
    );
    expect(result).toEqual({ fileId: "f1", uri: "/cache/thumbnails/f1.jpg", reason: "ok" });
  });

  it("downsamples rgb channels before true-color rendering", async () => {
    const mod = loadModule();
    const srcChannels = {
      r: new Float32Array(4),
      g: new Float32Array(4),
      b: new Float32Array(4),
    };
    const downChannels = {
      r: new Float32Array(1),
      g: new Float32Array(1),
      b: new Float32Array(1),
    };
    mockParseImageBuffer.mockResolvedValue({
      sourceType: "fits",
      rgbChannels: srcChannels,
      dimensions: { width: 2000, height: 1000 },
    });
    mockDownsampleRgbChannels.mockReturnValue({ channels: downChannels, width: 256, height: 128 });
    mockRenderTrueColor.mockReturnValue(new Uint8ClampedArray(256 * 128 * 4));
    mockSaveThumbnailFromRGBA.mockReturnValue("/cache/thumbnails/f1.jpg");

    const result = await mod.regenerateFileThumbnail(makeFile());

    expect(mockDownsampleRgbChannels).toHaveBeenCalledWith(srcChannels, 2000, 1000, 256);
    expect(mockRenderTrueColor).toHaveBeenCalledWith(
      expect.objectContaining({ channels: downChannels, width: 256, height: 128 }),
    );
    expect(mockSaveThumbnailFromRGBA).toHaveBeenCalledWith(
      "f1",
      expect.anything(),
      256,
      128,
      expect.anything(),
    );
    expect(result.reason).toBe("ok");
  });

  it("returns io when source file is missing", async () => {
    const mod = loadModule();
    mockFileExists.mockReturnValue(false);

    const result = await mod.regenerateFileThumbnail(makeFile());

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "io" });
  });

  it("returns skipped for audio files", async () => {
    const mod = loadModule();

    const result = await mod.regenerateFileThumbnail(makeFile({ sourceType: "audio" }));

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "skipped" });
  });

  it("returns corrupt and logs when parsing throws", async () => {
    const mod = loadModule();
    mockParseImageBuffer.mockRejectedValue(new Error("bad header"));

    const result = await mod.regenerateFileThumbnail(makeFile());

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "corrupt" });
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it("returns corrupt when parsed dimensions are invalid", async () => {
    const mod = loadModule();
    mockParseImageBuffer.mockResolvedValue({
      sourceType: "fits",
      pixels: new Float32Array(0),
      dimensions: { width: 0, height: 0 },
    });

    const result = await mod.regenerateFileThumbnail(makeFile());

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "corrupt" });
  });

  it("returns io and logs when reading the file throws", async () => {
    const mod = loadModule();
    mockArrayBuffer.mockRejectedValue(new Error("read error"));

    const result = await mod.regenerateFileThumbnail(makeFile());

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "io" });
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it("returns io and logs when video thumbnail generation throws", async () => {
    const mod = loadModule();
    mockSaveThumbnailFromVideo.mockRejectedValue(new Error("video backend died"));

    const result = await mod.regenerateFileThumbnail(makeFile({ sourceType: "video" }));

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "io" });
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it("returns ok with uri for successful video thumbnails", async () => {
    const mod = loadModule();
    mockSaveThumbnailFromVideo.mockResolvedValue("/cache/thumbnails/f1.jpg");

    const result = await mod.regenerateFileThumbnail(makeFile({ sourceType: "video" }));

    expect(result).toEqual({ fileId: "f1", uri: "/cache/thumbnails/f1.jpg", reason: "ok" });
  });

  it("returns corrupt when encode/save fails for raster images", async () => {
    const mod = loadModule();
    mockParseImageBuffer.mockResolvedValue({
      sourceType: "raster",
      rgba: new Uint8Array(4),
      dimensions: { width: 1, height: 1 },
    });
    mockSaveThumbnailFromRGBA.mockReturnValue(null);

    const result = await mod.regenerateFileThumbnail(makeFile({ filename: "img.png" }));

    expect(result).toEqual({ fileId: "f1", uri: null, reason: "corrupt" });
  });
});
