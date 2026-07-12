import { act, renderHook } from "@testing-library/react-native";
import { useFitsFile } from "../useFitsFile";
import type { ImageParseResult } from "../../../lib/import/imageParsePipeline";
import { clearPixelCache } from "../../../lib/cache/pixelCache";
import { clearImageLoadCache, getImageLoadCache } from "../../../lib/cache/imageLoadCache";

jest.mock("../../../lib/fits/parser", () => ({
  getImagePixels: jest.fn(),
  getImageChannels: jest.fn(),
  isRgbCube: jest.fn(() => ({ isRgb: false, width: 0, height: 0 })),
  getImageDimensions: jest.fn(),
  getHDUList: jest.fn(() => [{ index: 0, type: "image", hasData: true }]),
  extractMetadata: jest.fn((_fits: unknown, fileInfo: { filename: string }) => ({
    filename: fileInfo.filename,
    filepath: "/tmp/big.fits",
    fileSize: 0,
    bitpix: 16,
    naxis: 2,
    naxis1: 8000,
    naxis2: 6000,
    frameType: "light",
    frameTypeSource: "filename",
  })),
}));

const mockCreateFileByteRangeReader = jest.fn((_filepath?: string) => ({
  read: jest.fn(async () => new Uint8Array(0)),
  close: jest.fn(),
}));
const mockStreamingDownsampleFits = jest.fn(
  (..._args: unknown[]): Promise<unknown> => Promise.resolve(undefined),
);

jest.mock("../../../lib/utils/fileManager", () => ({
  readFileAsArrayBuffer: jest.fn(),
  generateFileId: jest.fn(() => "fid-1"),
  getFileCacheFingerprint: jest.fn((filepath: string, fallbackFileSize?: number) => ({
    fileSize: fallbackFileSize ?? 0,
    mtimeMs: 1700000000000,
    cacheKey: `${filepath}::${fallbackFileSize ?? 0}::1700000000000`,
    strictUsable: true,
  })),
  createFileByteRangeReader: (filepath: string) => mockCreateFileByteRangeReader(filepath),
}));

jest.mock("../../../lib/fits/streamingFitsLoader", () => ({
  streamingDownsampleFits: (reader: unknown, options: unknown) =>
    mockStreamingDownsampleFits(reader, options),
}));

jest.mock("../../../lib/import/imageParsePipeline", () => ({
  parseImageBuffer: jest.fn(),
}));

const mockGetRuntimeDiskCacheBuffer = jest.fn();
const mockSetRuntimeDiskCacheBuffer = jest.fn();

jest.mock("../../../lib/cache/runtimeDiskCache", () => ({
  getRuntimeDiskCacheBuffer: (...args: unknown[]) => mockGetRuntimeDiskCacheBuffer(...args),
  setRuntimeDiskCacheBuffer: (...args: unknown[]) => mockSetRuntimeDiskCacheBuffer(...args),
}));

jest.mock("../../../lib/logger", () => {
  const actual = jest.requireActual("../../../lib/logger") as typeof import("../../../lib/logger");
  return {
    ...actual,
    Logger: {
      ...actual.Logger,
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
    },
  };
});

const parserMock = jest.requireMock("../../../lib/fits/parser") as {
  getImagePixels: jest.Mock;
  getImageChannels: jest.Mock;
  isRgbCube: jest.Mock;
  getImageDimensions: jest.Mock;
  getHDUList: jest.Mock;
};

const fileMock = jest.requireMock("../../../lib/utils/fileManager") as {
  readFileAsArrayBuffer: jest.Mock;
  getFileCacheFingerprint: jest.Mock;
};

const pipelineMock = jest.requireMock("../../../lib/import/imageParsePipeline") as {
  parseImageBuffer: jest.Mock;
};

function createFitsParseResult(overrides: Partial<ImageParseResult> = {}): ImageParseResult {
  return {
    detectedFormat: { id: "fits", sourceType: "fits", label: "FITS", extensions: [".fits"] },
    sourceType: "fits",
    sourceFormat: "fits",
    fits: { fits: true } as any,
    rasterFrameProvider: null,
    pixels: new Float32Array([0, 1, 2, 3]),
    rgbChannels: null,
    dimensions: {
      width: 2,
      height: 2,
      depth: 1,
      isDataCube: false,
    },
    headers: [{ key: "SIMPLE", value: true }],
    comments: ["comment"],
    history: ["history"],
    metadataBase: {
      filename: "a.fits",
      filepath: "/tmp/a.fits",
      fileSize: 10,
      frameType: "light",
      frameTypeSource: "filename",
    } as any,
    decodeStatus: "ready",
    decodeError: undefined,
    ...overrides,
  };
}

function createRasterParseResult(overrides: Partial<ImageParseResult> = {}): ImageParseResult {
  return {
    detectedFormat: { id: "tiff", sourceType: "raster", label: "TIFF", extensions: [".tiff"] },
    sourceType: "raster",
    sourceFormat: "tiff",
    fits: null,
    rasterFrameProvider: {
      pageCount: 2,
      pages: [],
      getHeaders: jest.fn(),
      getFrame: jest.fn(async (index: number) => ({
        index,
        width: 2,
        height: 2,
        bitDepth: 16,
        sampleFormat: "uint",
        photometric: 1,
        compression: 5,
        orientation: 1,
        rgba: new Uint8Array([255, 255, 255, 255]),
        pixels: new Float32Array([index, index + 1, index + 2, index + 3]),
        channels: null,
        headers: [{ key: "TIFF_PAGE", value: index }],
      })),
    } as any,
    pixels: new Float32Array([0, 1, 2, 3]),
    rgbChannels: null,
    dimensions: {
      width: 2,
      height: 2,
      depth: 2,
      isDataCube: true,
    },
    headers: [{ key: "TIFF_PAGE", value: 0 }],
    comments: [],
    history: [],
    metadataBase: {
      filename: "a.tiff",
      filepath: "/tmp/a.tiff",
      fileSize: 10,
      frameType: "light",
      frameTypeSource: "filename",
      naxis3: 2,
      bitpix: 16,
    } as any,
    decodeStatus: "ready",
    decodeError: undefined,
    rgba: new Uint8Array([255, 255, 255, 255]),
    ...overrides,
  };
}

describe("useFitsFile", () => {
  beforeEach(() => {
    clearPixelCache();
    clearImageLoadCache();
    jest.clearAllMocks();
    fileMock.readFileAsArrayBuffer.mockResolvedValue(new ArrayBuffer(8));
    fileMock.getFileCacheFingerprint.mockImplementation(
      (filepath: string, fallbackFileSize?: number) => ({
        fileSize: fallbackFileSize ?? 0,
        mtimeMs: 1700000000000,
        cacheKey: `${filepath}::${fallbackFileSize ?? 0}::1700000000000`,
        strictUsable: true,
      }),
    );
    parserMock.getImagePixels.mockResolvedValue(new Float32Array([0, 1, 2, 3]));
    parserMock.getImageDimensions.mockReturnValue({
      width: 2,
      height: 2,
      depth: 1,
      isDataCube: false,
    });
    parserMock.isRgbCube.mockReturnValue({ isRgb: false, width: 0, height: 0 });
    parserMock.getImageChannels.mockResolvedValue(null);
    pipelineMock.parseImageBuffer.mockResolvedValue(createFitsParseResult());
    mockGetRuntimeDiskCacheBuffer.mockResolvedValue(null);
    mockSetRuntimeDiskCacheBuffer.mockResolvedValue(undefined);
  });

  it("loads fits from path and supports frame loading/reset", async () => {
    const { result } = renderHook(() => useFitsFile());

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });

    expect(pipelineMock.parseImageBuffer).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: "a.fits",
        filepath: "/tmp/a.fits",
      }),
    );
    expect(result.current.fits).toEqual({ fits: true });
    expect(result.current.metadata).toEqual(
      expect.objectContaining({
        id: "fid-1",
        sourceType: "fits",
        sourceFormat: "fits",
      }),
    );

    await act(async () => {
      await result.current.loadFrame(3, 0);
    });
    expect(parserMock.getImagePixels).toHaveBeenCalledWith({ fits: true }, 0, 3);

    act(() => {
      result.current.reset();
    });
    expect(result.current.fits).toBeNull();
    expect(result.current.metadata).toBeNull();
    expect(result.current.pixels).toBeNull();
    expect(result.current.sourceBuffer).toBeNull();
  });

  it("loads raster from path and supports multipage frame switching", async () => {
    pipelineMock.parseImageBuffer.mockResolvedValueOnce(createRasterParseResult());
    const { result } = renderHook(() => useFitsFile());

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.tiff", "a.tiff", 10);
    });

    expect(result.current.fits).toBeNull();
    expect(result.current.dimensions).toEqual({
      width: 2,
      height: 2,
      depth: 2,
      isDataCube: true,
    });
    expect(result.current.metadata).toEqual(
      expect.objectContaining({
        sourceType: "raster",
        sourceFormat: "tiff",
      }),
    );

    await act(async () => {
      await result.current.loadFrame(1);
    });
    expect(result.current.headers).toEqual([{ key: "TIFF_PAGE", value: 1 }]);
  });

  it("loads from buffer via unified parser", async () => {
    const { result } = renderHook(() => useFitsFile());

    await act(async () => {
      await result.current.loadFromBuffer(new ArrayBuffer(8), "stack.xisf", 8);
    });

    expect(pipelineMock.parseImageBuffer).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: "stack.xisf",
        filepath: "memory://stack.xisf",
      }),
    );
    expect(result.current.metadata).toEqual(
      expect.objectContaining({
        sourceType: "fits",
      }),
    );
  });

  it("clears previous state when subsequent load fails", async () => {
    const { result } = renderHook(() => useFitsFile());

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });
    expect(result.current.metadata).not.toBeNull();

    pipelineMock.parseImageBuffer.mockRejectedValueOnce(new Error("Unsupported image format"));
    await act(async () => {
      await result.current.loadFromPath("/tmp/b.bin", "b.bin", 10);
    });

    expect(result.current.error).toBe("Unsupported image format");
    expect(result.current.metadata).toBeNull();
    expect(result.current.pixels).toBeNull();
    expect(result.current.sourceBuffer).toBeNull();
  });

  it("reopens same file from cache without disk read or re-parse", async () => {
    const { result } = renderHook(() => useFitsFile());

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });
    expect(fileMock.readFileAsArrayBuffer).toHaveBeenCalledTimes(1);
    expect(pipelineMock.parseImageBuffer).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });
    expect(fileMock.readFileAsArrayBuffer).toHaveBeenCalledTimes(1);
    expect(pipelineMock.parseImageBuffer).toHaveBeenCalledTimes(1);
  });

  it("uses in-memory parsed snapshot when pixel cache misses", async () => {
    const { result } = renderHook(() => useFitsFile());

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });

    clearPixelCache();
    fileMock.readFileAsArrayBuffer.mockClear();
    pipelineMock.parseImageBuffer.mockClear();
    parserMock.getImagePixels.mockClear();

    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });

    expect(fileMock.readFileAsArrayBuffer).not.toHaveBeenCalled();
    expect(pipelineMock.parseImageBuffer).not.toHaveBeenCalled();
    expect(parserMock.getImagePixels).toHaveBeenCalledWith({ fits: true });
  });

  it("treats mtime change as strict cache miss", async () => {
    fileMock.getFileCacheFingerprint
      .mockImplementationOnce((filepath: string, fallbackFileSize?: number) => ({
        fileSize: fallbackFileSize ?? 0,
        mtimeMs: 1700000000000,
        cacheKey: `${filepath}::${fallbackFileSize ?? 0}::1700000000000`,
        strictUsable: true,
      }))
      .mockImplementationOnce((filepath: string, fallbackFileSize?: number) => ({
        fileSize: fallbackFileSize ?? 0,
        mtimeMs: 1700000001000,
        cacheKey: `${filepath}::${fallbackFileSize ?? 0}::1700000001000`,
        strictUsable: true,
      }));

    const { result } = renderHook(() => useFitsFile());
    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });

    expect(fileMock.readFileAsArrayBuffer).toHaveBeenCalledTimes(2);
    expect(pipelineMock.parseImageBuffer).toHaveBeenCalledTimes(2);
  });

  it("falls back to safe full load when strict fingerprint is unavailable", async () => {
    fileMock.getFileCacheFingerprint.mockImplementation(
      (filepath: string, fallbackFileSize?: number) => ({
        fileSize: fallbackFileSize ?? 0,
        mtimeMs: null,
        cacheKey: `${filepath}::${fallbackFileSize ?? 0}`,
        strictUsable: false,
      }),
    );

    const { result } = renderHook(() => useFitsFile());
    await act(async () => {
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
      await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
    });

    expect(fileMock.readFileAsArrayBuffer).toHaveBeenCalledTimes(2);
    expect(pipelineMock.parseImageBuffer).toHaveBeenCalledTimes(2);
    expect(getImageLoadCache("/tmp/a.fits::10")).toBeNull();
  });

  describe("large-file streaming load", () => {
    const HUGE = 300 * 1024 * 1024; // > 256MB threshold

    it("stream-downsamples a very large uncompressed FITS instead of full reading", async () => {
      mockStreamingDownsampleFits.mockResolvedValue({
        pixels: new Float32Array([1, 2, 3, 4]),
        width: 2048,
        height: 1536,
        dataMin: 0,
        dataMax: 100,
        header: { cards: {}, naxis1: 8000, naxis2: 6000, bitpix: 16, dataOffset: 2880 },
      });

      const { result } = renderHook(() => useFitsFile());
      await act(async () => {
        await result.current.loadFromPath("/tmp/big.fits", "big.fits", HUGE);
      });

      // Streaming path used: no full read, no fitsjs parse.
      expect(mockCreateFileByteRangeReader).toHaveBeenCalledWith("/tmp/big.fits");
      expect(mockStreamingDownsampleFits).toHaveBeenCalledTimes(1);
      expect(fileMock.readFileAsArrayBuffer).not.toHaveBeenCalled();
      expect(pipelineMock.parseImageBuffer).not.toHaveBeenCalled();

      // Presented as a (downsampled) image with the approximate flag set.
      expect(result.current.dimensions).toEqual({
        width: 2048,
        height: 1536,
        depth: 1,
        isDataCube: false,
      });
      expect(Array.from(result.current.pixels ?? [])).toEqual([1, 2, 3, 4]);
      expect(result.current.isDownsampledStream).toBe(true);
      expect(result.current.metadata?.sourceType).toBe("fits");
    });

    it("surfaces streaming progress percent through the hook state", async () => {
      mockStreamingDownsampleFits.mockImplementation(async (_reader, options) => {
        const opts = options as { onProgress?: (fraction: number) => void };
        opts.onProgress?.(0.25);
        opts.onProgress?.(0.5);
        return {
          pixels: new Float32Array([1, 2, 3, 4]),
          width: 2,
          height: 2,
          dataMin: 0,
          dataMax: 4,
          header: { cards: {}, naxis1: 8000, naxis2: 6000, bitpix: 16, dataOffset: 2880 },
        };
      });

      const { result } = renderHook(() => useFitsFile());
      await act(async () => {
        await result.current.loadFromPath("/tmp/big.fits", "big.fits", HUGE);
      });

      expect(mockStreamingDownsampleFits).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ onProgress: expect.any(Function) }),
      );
      // The last reported fraction (50%) remains as the final progress value.
      expect(result.current.progress).toEqual({ phase: "reading", percent: 50 });
    });

    it("closes the byte-range reader after a streaming load", async () => {
      const reader = { read: jest.fn(async () => new Uint8Array(0)), close: jest.fn() };
      mockCreateFileByteRangeReader.mockReturnValueOnce(reader);
      mockStreamingDownsampleFits.mockResolvedValue({
        pixels: new Float32Array([1, 2, 3, 4]),
        width: 2,
        height: 2,
        dataMin: 0,
        dataMax: 4,
        header: { cards: {}, naxis1: 8000, naxis2: 6000, bitpix: 16, dataOffset: 2880 },
      });

      const { result } = renderHook(() => useFitsFile());
      await act(async () => {
        await result.current.loadFromPath("/tmp/big.fits", "big.fits", HUGE);
      });
      expect(reader.close).toHaveBeenCalledTimes(1);
    });

    it("falls back to the normal full-read path when streaming throws", async () => {
      mockStreamingDownsampleFits.mockRejectedValue(new Error("read error"));
      pipelineMock.parseImageBuffer.mockResolvedValue(
        createFitsParseResult({ metadataBase: { filename: "big.fits" } as any }),
      );

      const { result } = renderHook(() => useFitsFile());
      await act(async () => {
        await result.current.loadFromPath("/tmp/big.fits", "big.fits", HUGE);
      });

      expect(fileMock.readFileAsArrayBuffer).toHaveBeenCalledTimes(1);
      expect(pipelineMock.parseImageBuffer).toHaveBeenCalledTimes(1);
      expect(result.current.isDownsampledStream).toBe(false);
    });

    it("does not stream small FITS files", async () => {
      const { result } = renderHook(() => useFitsFile());
      await act(async () => {
        await result.current.loadFromPath("/tmp/a.fits", "a.fits", 10);
      });
      expect(mockCreateFileByteRangeReader).not.toHaveBeenCalled();
      expect(mockStreamingDownsampleFits).not.toHaveBeenCalled();
    });

    it("does not stream large compressed FITS (.gz cannot be range-read)", async () => {
      const { result } = renderHook(() => useFitsFile());
      await act(async () => {
        await result.current.loadFromPath("/tmp/big.fits.gz", "big.fits.gz", HUGE);
      });
      expect(mockStreamingDownsampleFits).not.toHaveBeenCalled();
      // Falls through to the normal load path.
      expect(fileMock.readFileAsArrayBuffer).toHaveBeenCalled();
    });
  });
});
