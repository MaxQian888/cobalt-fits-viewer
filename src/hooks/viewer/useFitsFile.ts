/**
 * FITS 文件加载 Hook
 */

import { useReducer, useCallback } from "react";
import { FITS } from "fitsjs-ng";
import {
  getImagePixels,
  getImageDimensions,
  getHDUList,
  getImageChannels,
  isRgbCube,
  extractMetadata,
} from "../../lib/fits/parser";
import type { FitsMetadata, HeaderKeyword } from "../../lib/fits/types";
import {
  readFileAsArrayBuffer,
  generateFileId,
  getFileCacheFingerprint,
  createFileByteRangeReader,
} from "../../lib/utils/fileManager";
import {
  streamingDownsampleFits,
  type StreamingFitsHeader,
} from "../../lib/fits/streamingFitsLoader";
import { isFitsFamilyFilename } from "../../lib/import/fileFormat";
import { InteractionManager } from "../../lib/utils/interactionManager";
import { LOG_TAGS, Logger } from "../../lib/logger";
import type { RasterFrameProvider } from "../../lib/image/tiff/decoder";
import { parseImageBuffer, type ImageParseResult } from "../../lib/import/imageParsePipeline";
import { useSettingsStore } from "../../stores/app/useSettingsStore";
import { getPixelCache } from "../../lib/cache/pixelCache";
import { getImageLoadCache, type ImageLoadCacheEntry } from "../../lib/cache/imageLoadCache";
import {
  hydratePixelCacheFromImageSnapshot,
  warmImageCachesFromFile,
  writeImageCachesFromParsed,
} from "../../lib/cache/imageLoadWorkflow";

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * 等导航转场等交互结束后再开始重的同步解析，避免推屏动画掉帧。
 * 带兜底超时：即使交互一直不结束也最多等 timeoutMs。
 */
function waitForInteractions(timeoutMs = 300): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    InteractionManager.runAfterInteractions(finish);
  });
}

// 超过此字节数的未压缩 FITS 走流式降采样加载（避免整文件进内存）。
const LARGE_FILE_STREAM_THRESHOLD_BYTES = 256 * 1024 * 1024;
// 流式降采样的显示目标最长边（≤4M 像素 ≈ 16MB Float32，GPU/CPU 都轻松）。
const STREAM_TARGET_DIM = 2048;
// 小于此体积的文件解析极快，无需为转场动画延迟加载。
const DEFER_FOR_INTERACTIONS_MIN_BYTES = 4 * 1024 * 1024;
// 栅格图（照片等）显示用途的最长边上限：与 GPU 纹理封顶一致（4096），
// 超大照片在原生侧先缩放，显示无损、JS 侧像素工作量骤降。
export const RASTER_DISPLAY_MAX_DIM = 4096;

/** 加载进度：phase 用于 UI 文案，percent 仅在可度量时非空（流式加载）。 */
export interface FitsLoadProgress {
  phase: "reading" | "parsing";
  percent: number | null;
}

const initialLoadProgress: FitsLoadProgress = { phase: "reading", percent: null };

/** 是否应对该文件走流式加载：大体积、未压缩 FITS（.gz/.fz 无法随机读，排除）。 */
export function shouldStreamLargeFits(
  filename: string,
  fileSize: number,
  thresholdBytes: number = LARGE_FILE_STREAM_THRESHOLD_BYTES,
): boolean {
  if (thresholdBytes <= 0 || fileSize < thresholdBytes) return false;
  if (!isFitsFamilyFilename(filename)) return false;
  const lower = filename.toLowerCase();
  if (lower.endsWith(".gz") || lower.endsWith(".fz")) return false;
  return true;
}

/** 用流式 header 卡片构造 extractMetadata 可消费的最小 FITS 适配器。 */
function buildStreamingMetadataBase(
  header: StreamingFitsHeader,
  fileInfo: { filename: string; filepath: string; fileSize: number },
  classificationConfig: Parameters<typeof extractMetadata>[2],
) {
  const fitsLike = {
    getHeader: () => ({
      get: (key: string): string | number | undefined => {
        const raw = header.cards[key];
        if (raw === undefined) return undefined;
        if (/^[TF]$/.test(raw)) return raw;
        const n = Number(raw);
        return raw !== "" && Number.isFinite(n) ? n : raw;
      },
    }),
  };
  return extractMetadata(fitsLike as never, fileInfo, classificationConfig);
}

interface UseFitsFileReturn {
  fits: FITS | null;
  metadata: FitsMetadata | null;
  headers: HeaderKeyword[];
  comments: string[];
  history: string[];
  pixels: Float32Array | null;
  rgbChannels: { r: Float32Array; g: Float32Array; b: Float32Array } | null;
  sourceBuffer: ArrayBuffer | null;
  dimensions: { width: number; height: number; depth: number; isDataCube: boolean } | null;
  hduList: Array<{ index: number; type: string | null; hasData: boolean }>;
  /** 当前图像是流式降采样预览（原分辨率不常驻；像素值/统计为近似）。 */
  isDownsampledStream: boolean;
  isLoading: boolean;
  /** 加载中阶段与可选百分比进度（isLoading 为 true 时有意义）。 */
  progress: FitsLoadProgress;
  error: string | null;
  loadFromPath: (filepath: string, filename: string, fileSize: number) => Promise<void>;
  loadFromBuffer: (buffer: ArrayBuffer, filename: string, fileSize: number) => Promise<void>;
  loadFrame: (frame: number, hduIndex?: number) => Promise<void>;
  reset: () => void;
}

interface FitsFileState {
  fits: FITS | null;
  metadata: FitsMetadata | null;
  headers: HeaderKeyword[];
  comments: string[];
  history: string[];
  pixels: Float32Array | null;
  rgbChannels: { r: Float32Array; g: Float32Array; b: Float32Array } | null;
  sourceBuffer: ArrayBuffer | null;
  dimensions: { width: number; height: number; depth: number; isDataCube: boolean } | null;
  hduList: Array<{ index: number; type: string | null; hasData: boolean }>;
  rasterFrameProvider: RasterFrameProvider | null;
  isDownsampledStream: boolean;
  isLoading: boolean;
  progress: FitsLoadProgress;
  error: string | null;
}

type FitsFileAction =
  | { type: "LOAD_START" }
  | {
      type: "LOAD_FITS";
      payload: Omit<
        FitsFileState,
        | "isLoading"
        | "progress"
        | "error"
        | "pixels"
        | "rgbChannels"
        | "rasterFrameProvider"
        | "isDownsampledStream"
      > & { rasterFrameProvider?: RasterFrameProvider | null };
    }
  | { type: "SET_PIXELS"; pixels: Float32Array | null; rgbChannels?: FitsFileState["rgbChannels"] }
  | {
      type: "LOAD_RASTER";
      payload: Omit<
        FitsFileState,
        "isLoading" | "progress" | "error" | "fits" | "isDownsampledStream"
      > & {
        isDownsampledStream?: boolean;
      };
    }
  | {
      type: "LOAD_FRAME";
      payload: Partial<
        Pick<FitsFileState, "pixels" | "rgbChannels" | "dimensions" | "headers" | "metadata">
      >;
    }
  | { type: "SET_PROGRESS"; progress: FitsLoadProgress }
  | { type: "LOAD_ERROR"; error: string }
  | { type: "LOAD_END" }
  | { type: "RESET" };

const initialFitsState: FitsFileState = {
  fits: null,
  metadata: null,
  headers: [],
  comments: [],
  history: [],
  pixels: null,
  rgbChannels: null,
  sourceBuffer: null,
  dimensions: null,
  hduList: [],
  rasterFrameProvider: null,
  isDownsampledStream: false,
  isLoading: false,
  progress: initialLoadProgress,
  error: null,
};

function fitsFileReducer(state: FitsFileState, action: FitsFileAction): FitsFileState {
  switch (action.type) {
    case "LOAD_START":
      return { ...state, isLoading: true, progress: initialLoadProgress, error: null };
    case "SET_PROGRESS":
      return { ...state, progress: action.progress };
    case "LOAD_FITS":
      return {
        ...state,
        fits: action.payload.fits,
        metadata: action.payload.metadata,
        headers: action.payload.headers,
        comments: action.payload.comments,
        history: action.payload.history,
        sourceBuffer: action.payload.sourceBuffer,
        dimensions: action.payload.dimensions,
        hduList: action.payload.hduList,
        rasterFrameProvider: action.payload.rasterFrameProvider ?? null,
        rgbChannels: null,
        isDownsampledStream: false,
      };
    case "SET_PIXELS":
      return {
        ...state,
        pixels: action.pixels,
        rgbChannels: action.rgbChannels !== undefined ? action.rgbChannels : state.rgbChannels,
      };
    case "LOAD_RASTER":
      return {
        ...state,
        fits: null,
        metadata: action.payload.metadata,
        headers: action.payload.headers,
        comments: action.payload.comments,
        history: action.payload.history,
        pixels: action.payload.pixels,
        rgbChannels: action.payload.rgbChannels,
        sourceBuffer: action.payload.sourceBuffer,
        dimensions: action.payload.dimensions,
        hduList: action.payload.hduList,
        rasterFrameProvider: action.payload.rasterFrameProvider,
        isDownsampledStream: action.payload.isDownsampledStream ?? false,
      };
    case "LOAD_FRAME":
      return { ...state, ...action.payload };
    case "LOAD_ERROR":
      return { ...initialFitsState, error: action.error };
    case "LOAD_END":
      return { ...state, isLoading: false };
    case "RESET":
      return initialFitsState;
    default:
      return state;
  }
}

export function useFitsFile(): UseFitsFileReturn {
  const [state, dispatch] = useReducer(fitsFileReducer, initialFitsState);
  const frameClassificationConfig = useSettingsStore((s) => s.frameClassificationConfig);

  const toFullMetadata = useCallback(
    (source: {
      metadataBase: ImageParseResult["metadataBase"];
      sourceType: ImageParseResult["sourceType"];
      sourceFormat: ImageParseResult["sourceFormat"];
      decodeStatus: FitsMetadata["decodeStatus"];
      decodeError?: string;
      serInfo?: FitsMetadata["serInfo"];
    }): FitsMetadata => {
      return {
        ...source.metadataBase,
        id: generateFileId(),
        importDate: Date.now(),
        isFavorite: false,
        tags: [],
        albumIds: [],
        sourceType: source.sourceType,
        sourceFormat: source.sourceFormat,
        mediaKind: "image",
        decodeStatus: source.decodeStatus,
        decodeError: source.decodeError,
        ...(source.serInfo ? { serInfo: source.serInfo } : {}),
      };
    },
    [],
  );

  const applyParsedResult = useCallback(
    (parsed: ImageParseResult, sourceBuffer: ArrayBuffer) => {
      const fullMeta = toFullMetadata({
        metadataBase: parsed.metadataBase,
        sourceType: parsed.sourceType,
        sourceFormat: parsed.sourceFormat,
        decodeStatus: parsed.decodeStatus,
        decodeError: parsed.decodeError,
        serInfo: parsed.serInfo,
      });

      if (parsed.sourceType === "fits") {
        if (!parsed.fits) {
          throw new Error("Failed to decode image data");
        }
        dispatch({
          type: "LOAD_FITS",
          payload: {
            fits: parsed.fits,
            metadata: fullMeta,
            headers: parsed.headers,
            comments: parsed.comments,
            history: parsed.history,
            sourceBuffer,
            dimensions: parsed.dimensions,
            hduList: getHDUList(parsed.fits),
            rasterFrameProvider: null,
          },
        });
        return;
      }

      dispatch({
        type: "LOAD_RASTER",
        payload: {
          metadata: fullMeta,
          headers: parsed.headers,
          comments: parsed.comments,
          history: parsed.history,
          pixels: parsed.pixels,
          rgbChannels: parsed.rgbChannels,
          sourceBuffer,
          dimensions: parsed.dimensions,
          hduList: [],
          rasterFrameProvider: parsed.rasterFrameProvider,
          isDownsampledStream: parsed.isDownsampled ?? false,
        },
      });
    },
    [toFullMetadata],
  );

  const applyImageLoadCacheSnapshot = useCallback(
    async (snapshot: ImageLoadCacheEntry, cacheKey: string, filename: string, fileSize: number) => {
      const fullMeta = toFullMetadata({
        metadataBase: snapshot.metadataBase,
        sourceType: snapshot.sourceType,
        sourceFormat: snapshot.sourceFormat,
        decodeStatus: snapshot.decodeStatus,
        decodeError: snapshot.decodeError,
        serInfo: snapshot.serInfo,
      });

      if (snapshot.sourceType === "fits") {
        if (!snapshot.fits) {
          throw new Error("Failed to decode image data");
        }

        dispatch({
          type: "LOAD_FITS",
          payload: {
            fits: snapshot.fits,
            metadata: fullMeta,
            headers: snapshot.headers,
            comments: snapshot.comments,
            history: snapshot.history,
            sourceBuffer: snapshot.sourceBuffer,
            dimensions: snapshot.dimensions,
            hduList: snapshot.hduList,
            rasterFrameProvider: null,
          },
        });

        const pixelCached = getPixelCache(cacheKey);
        if (pixelCached) {
          Logger.info(LOG_TAGS.FitsFile, `Pixel cache hit: ${filename}`, { fileSize });
          dispatch({
            type: "SET_PIXELS",
            pixels: pixelCached.pixels,
            rgbChannels: pixelCached.rgbChannels,
          });
          return;
        }

        const hydrated = await hydratePixelCacheFromImageSnapshot(cacheKey, snapshot);
        dispatch({
          type: "SET_PIXELS",
          pixels: hydrated?.pixels ?? null,
          rgbChannels: hydrated?.rgbChannels ?? null,
        });
        return;
      }

      // 非 TIFF 栅格图：直接复用缓存快照里的解码结果，避免二次解码。
      let pixels: Float32Array | null = snapshot.pixels;
      let rgbChannels: { r: Float32Array; g: Float32Array; b: Float32Array } | null =
        snapshot.rgbChannels;
      let headers = snapshot.headers;
      let dimensions = snapshot.dimensions;
      let metadata = fullMeta;

      if (snapshot.rasterFrameProvider) {
        const loaded = await snapshot.rasterFrameProvider.getFrame(0);
        pixels = loaded.pixels;
        rgbChannels = loaded.channels;
        headers = loaded.headers;
        dimensions = {
          width: loaded.width,
          height: loaded.height,
          depth: snapshot.rasterFrameProvider.pageCount,
          isDataCube: snapshot.rasterFrameProvider.pageCount > 1,
        };
        metadata = {
          ...fullMeta,
          naxis1: loaded.width,
          naxis2: loaded.height,
          naxis3: snapshot.rasterFrameProvider.pageCount,
          bitpix: loaded.bitDepth,
          decodeStatus: "ready",
          decodeError: undefined,
        };
      }

      dispatch({
        type: "LOAD_RASTER",
        payload: {
          metadata,
          headers,
          comments: snapshot.comments,
          history: snapshot.history,
          pixels,
          rgbChannels,
          sourceBuffer: snapshot.sourceBuffer,
          dimensions,
          hduList: snapshot.hduList,
          rasterFrameProvider: snapshot.rasterFrameProvider,
          isDownsampledStream: snapshot.isDownsampled,
        },
      });
    },
    [toFullMetadata],
  );

  const loadStreamingFits = useCallback(
    async (filepath: string, filename: string, fileSize: number): Promise<boolean> => {
      const reader = createFileByteRangeReader(filepath);
      try {
        let lastPercent = -1;
        const result = await streamingDownsampleFits(reader.read, {
          targetMaxDim: STREAM_TARGET_DIM,
          onProgress: (fraction) => {
            const percent = Math.round(fraction * 100);
            if (percent === lastPercent) return;
            lastPercent = percent;
            dispatch({ type: "SET_PROGRESS", progress: { phase: "reading", percent } });
          },
        });
        const metadataBase = buildStreamingMetadataBase(
          result.header,
          { filename, filepath, fileSize },
          frameClassificationConfig,
        );
        const metadata = toFullMetadata({
          metadataBase,
          sourceType: "fits",
          sourceFormat: "fits",
          decodeStatus: "ready",
        });
        dispatch({
          type: "LOAD_RASTER",
          payload: {
            metadata,
            headers: [],
            comments: [],
            history: [],
            pixels: result.pixels,
            rgbChannels: null,
            sourceBuffer: null,
            dimensions: {
              width: result.width,
              height: result.height,
              depth: 1,
              isDataCube: false,
            },
            hduList: [],
            rasterFrameProvider: null,
            isDownsampledStream: true,
          },
        });
        return true;
      } catch (e) {
        Logger.warn(LOG_TAGS.FitsFile, `Streaming downsample failed: ${filename}`, e);
        return false;
      } finally {
        reader.close();
      }
    },
    [frameClassificationConfig, toFullMetadata],
  );

  const loadFromPath = useCallback(
    async (filepath: string, filename: string, fileSize: number) => {
      dispatch({ type: "LOAD_START" });
      try {
        await yieldToMain();

        const setPhase = (phase: FitsLoadProgress["phase"]) =>
          dispatch({ type: "SET_PROGRESS", progress: { phase, percent: null } });

        // Very large uncompressed FITS: stream-downsample so the whole file
        // never enters memory. The downsampled image is presented as a normal
        // (smaller) image — pixel values and stats are approximate.
        if (shouldStreamLargeFits(filename, fileSize)) {
          await waitForInteractions();
          const loaded = await loadStreamingFits(filepath, filename, fileSize);
          if (loaded) {
            Logger.info(LOG_TAGS.FitsFile, `Loaded (streaming downsample): ${filename}`, {
              fileSize,
            });
            return;
          }
          Logger.warn(
            LOG_TAGS.FitsFile,
            `Streaming load failed, falling back to full read: ${filename}`,
          );
        }

        const fingerprint = getFileCacheFingerprint(filepath, fileSize);
        const cacheKey = fingerprint.cacheKey;

        // Heavy parse ahead (no in-memory snapshot): let the navigation
        // transition finish first so the push animation doesn't drop frames.
        const hasMemorySnapshot = fingerprint.strictUsable && !!getImageLoadCache(cacheKey);
        if (!hasMemorySnapshot && fileSize >= DEFER_FOR_INTERACTIONS_MIN_BYTES) {
          await waitForInteractions();
        }

        if (fingerprint.strictUsable) {
          const warmedKey = await warmImageCachesFromFile(
            {
              filepath,
              filename,
              fileSize: fingerprint.fileSize || fileSize,
            },
            frameClassificationConfig,
            { onPhase: setPhase, displayMaxDim: RASTER_DISPLAY_MAX_DIM },
          );
          const imageLoadCached = warmedKey
            ? getImageLoadCache(warmedKey)
            : getImageLoadCache(cacheKey);
          if (imageLoadCached) {
            await applyImageLoadCacheSnapshot(imageLoadCached, cacheKey, filename, fileSize);
            Logger.info(LOG_TAGS.FitsFile, `Loaded from image cache: ${filename}`, { fileSize });
            return;
          }
        }

        const resolvedFileSize = fingerprint.fileSize || fileSize;
        const buffer = await readFileAsArrayBuffer(filepath);
        setPhase("parsing");
        const parsed = await parseImageBuffer({
          buffer,
          filename,
          filepath,
          fileSize: resolvedFileSize,
          frameClassificationConfig,
          displayMaxDim: RASTER_DISPLAY_MAX_DIM,
        });
        applyParsedResult(parsed, buffer);

        writeImageCachesFromParsed(cacheKey, parsed, buffer, fingerprint.strictUsable);

        if (parsed.sourceType === "fits") {
          const pixels = parsed.pixels;
          dispatch({ type: "SET_PIXELS", pixels, rgbChannels: parsed.rgbChannels });
        }

        Logger.info(LOG_TAGS.FitsFile, `Loaded: ${filename}`, {
          fileSize,
          format: parsed.detectedFormat.id,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to load image file";
        Logger.error(LOG_TAGS.FitsFile, `Load failed: ${filename}`, e);
        dispatch({ type: "LOAD_ERROR", error: msg });
      } finally {
        dispatch({ type: "LOAD_END" });
      }
    },
    [applyImageLoadCacheSnapshot, applyParsedResult, frameClassificationConfig, loadStreamingFits],
  );

  const loadFromBuffer = useCallback(
    async (buffer: ArrayBuffer, filename: string, fileSize: number) => {
      dispatch({ type: "LOAD_START" });
      try {
        await yieldToMain();
        dispatch({ type: "SET_PROGRESS", progress: { phase: "parsing", percent: null } });
        const parsed = await parseImageBuffer({
          buffer,
          filename,
          filepath: `memory://${filename}`,
          fileSize,
          frameClassificationConfig,
          displayMaxDim: RASTER_DISPLAY_MAX_DIM,
        });
        applyParsedResult(parsed, buffer);
        if (parsed.sourceType === "fits") {
          dispatch({
            type: "SET_PIXELS",
            pixels: parsed.pixels,
            rgbChannels: parsed.rgbChannels,
          });
        }
        Logger.info(LOG_TAGS.FitsFile, `Loaded from buffer: ${filename}`, {
          format: parsed.detectedFormat.id,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to parse image data";
        Logger.error(LOG_TAGS.FitsFile, `Buffer load failed: ${filename}`, e);
        dispatch({ type: "LOAD_ERROR", error: msg });
      } finally {
        dispatch({ type: "LOAD_END" });
      }
    },
    [applyParsedResult, frameClassificationConfig],
  );

  const loadFrame = useCallback(
    async (frame: number, hduIndex?: number) => {
      if (!state.fits && !state.rasterFrameProvider) return;
      dispatch({ type: "LOAD_START" });
      try {
        await yieldToMain();
        if (state.fits) {
          const dims = getImageDimensions(state.fits, hduIndex);
          const px = await getImagePixels(state.fits, hduIndex, frame);
          const rgb = isRgbCube(state.fits, hduIndex);
          let channels: { r: Float32Array; g: Float32Array; b: Float32Array } | null = null;
          if (rgb.isRgb) {
            const ch = await getImageChannels(state.fits, hduIndex);
            channels = ch ? { r: ch.r, g: ch.g, b: ch.b } : null;
          }
          dispatch({
            type: "LOAD_FRAME",
            payload: {
              pixels: px,
              rgbChannels: channels,
              ...(dims ? { dimensions: dims } : {}),
            },
          });
          Logger.debug(LOG_TAGS.FitsFile, `Frame loaded: ${frame}`, { hduIndex });
          return;
        }

        if (state.rasterFrameProvider) {
          const loaded = await state.rasterFrameProvider.getFrame(frame);
          const updatedMeta: Partial<FitsMetadata> | undefined = state.metadata
            ? {
                naxis1: loaded.width,
                naxis2: loaded.height,
                naxis3: state.rasterFrameProvider.pageCount,
                bitpix: loaded.bitDepth,
                decodeStatus: "ready" as const,
                decodeError: undefined,
              }
            : undefined;
          dispatch({
            type: "LOAD_FRAME",
            payload: {
              pixels: loaded.pixels,
              rgbChannels: loaded.channels,
              headers: loaded.headers,
              dimensions: {
                width: loaded.width,
                height: loaded.height,
                depth: state.rasterFrameProvider.pageCount,
                isDataCube: state.rasterFrameProvider.pageCount > 1,
              },
              ...(updatedMeta && state.metadata
                ? { metadata: { ...state.metadata, ...updatedMeta } }
                : {}),
            },
          });
          Logger.debug(LOG_TAGS.FitsFile, `Raster frame loaded: ${frame}`);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to load frame";
        Logger.error(LOG_TAGS.FitsFile, `Frame load failed: ${frame}`, e);
        dispatch({ type: "LOAD_ERROR", error: msg });
      } finally {
        dispatch({ type: "LOAD_END" });
      }
    },
    [state.fits, state.rasterFrameProvider, state.metadata],
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  return {
    fits: state.fits,
    metadata: state.metadata,
    headers: state.headers,
    comments: state.comments,
    history: state.history,
    pixels: state.pixels,
    rgbChannels: state.rgbChannels,
    sourceBuffer: state.sourceBuffer,
    dimensions: state.dimensions,
    hduList: state.hduList,
    isDownsampledStream: state.isDownsampledStream,
    isLoading: state.isLoading,
    progress: state.progress,
    error: state.error,
    loadFromPath,
    loadFromBuffer,
    loadFrame,
    reset,
  };
}
