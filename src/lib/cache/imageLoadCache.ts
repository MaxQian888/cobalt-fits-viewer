import type { FITS } from "fitsjs-ng";
import { getHDUList } from "../fits/parser";
import type { FitsMetadata, HeaderKeyword } from "../fits/types";
import type { RasterFrameProvider } from "../image/tiff/decoder";
import type { ImageParseResult } from "../import/imageParsePipeline";

export interface ImageLoadCacheEntry {
  sourceType: Extract<ImageParseResult["sourceType"], "fits" | "raster">;
  sourceFormat: NonNullable<FitsMetadata["sourceFormat"]>;
  fits: FITS | null;
  rasterFrameProvider: RasterFrameProvider | null;
  headers: HeaderKeyword[];
  comments: string[];
  history: string[];
  dimensions: ImageParseResult["dimensions"];
  hduList: Array<{ index: number; type: string | null; hasData: boolean }>;
  metadataBase: ImageParseResult["metadataBase"];
  decodeStatus: FitsMetadata["decodeStatus"];
  decodeError?: string;
  serInfo?: FitsMetadata["serInfo"];
  sourceBuffer: ArrayBuffer;
  /**
   * 栅格图（非 TIFF）解码后的像素数据。FITS 走 pixelCache，TIFF 走
   * rasterFrameProvider，这两类为 null。没有它，非 TIFF 栅格图从缓存
   * 快照恢复时会拿到空像素，viewer 只能重新解码甚至卡在加载态。
   */
  pixels: Float32Array | null;
  rgbChannels: { r: Float32Array; g: Float32Array; b: Float32Array } | null;
  /** 像素为按显示上限降采样后的近似数据。 */
  isDownsampled: boolean;
}

interface CacheSlot {
  key: string;
  entry: ImageLoadCacheEntry;
  byteSize: number;
}

const DEFAULT_MAX_ENTRIES = 2;
const DEFAULT_MAX_BYTES = 512 * 1024 * 1024; // 512 MB

let maxEntries = DEFAULT_MAX_ENTRIES;
let maxBytes = DEFAULT_MAX_BYTES;
const slots: CacheSlot[] = [];

function estimateByteSize(entry: ImageLoadCacheEntry): number {
  let total = entry.sourceBuffer.byteLength;
  if (entry.pixels) total += entry.pixels.byteLength;
  if (entry.rgbChannels) {
    total +=
      entry.rgbChannels.r.byteLength +
      entry.rgbChannels.g.byteLength +
      entry.rgbChannels.b.byteLength;
  }
  return total;
}

function totalBytes(): number {
  let total = 0;
  for (const slot of slots) {
    total += slot.byteSize;
  }
  return total;
}

function evictIfNeeded(): void {
  while (slots.length > maxEntries || totalBytes() > maxBytes) {
    if (slots.length === 0) break;
    slots.shift();
  }
}

export function createImageLoadCacheEntry(
  parsed: ImageParseResult,
  sourceBuffer: ArrayBuffer,
): ImageLoadCacheEntry {
  return {
    sourceType: parsed.sourceType,
    sourceFormat: parsed.sourceFormat,
    fits: parsed.fits,
    rasterFrameProvider: parsed.rasterFrameProvider,
    headers: parsed.headers,
    comments: parsed.comments,
    history: parsed.history,
    dimensions: parsed.dimensions,
    hduList: parsed.fits
      ? getHDUList(parsed.fits).map((item) => ({
          index: item.index,
          type: item.type ?? null,
          hasData: item.hasData,
        }))
      : [],
    metadataBase: parsed.metadataBase,
    decodeStatus: parsed.decodeStatus,
    decodeError: parsed.decodeError,
    serInfo: parsed.serInfo,
    sourceBuffer,
    // 只为非 TIFF 栅格图保留解码结果；FITS 像素由 pixelCache 管理，
    // TIFF 帧由 rasterFrameProvider 按需解码。
    pixels: parsed.sourceType === "raster" && !parsed.rasterFrameProvider ? parsed.pixels : null,
    rgbChannels:
      parsed.sourceType === "raster" && !parsed.rasterFrameProvider ? parsed.rgbChannels : null,
    isDownsampled: parsed.isDownsampled ?? false,
  };
}

export function getImageLoadCache(key: string): ImageLoadCacheEntry | null {
  const idx = slots.findIndex((slot) => slot.key === key);
  if (idx === -1) return null;

  const [slot] = slots.splice(idx, 1);
  slots.push(slot);
  return slot.entry;
}

export function setImageLoadCache(key: string, entry: ImageLoadCacheEntry): void {
  const idx = slots.findIndex((slot) => slot.key === key);
  if (idx !== -1) {
    slots.splice(idx, 1);
  }
  slots.push({
    key,
    entry,
    byteSize: estimateByteSize(entry),
  });
  evictIfNeeded();
}

export function clearImageLoadCache(): void {
  slots.length = 0;
}

export function configureImageLoadCache(opts: { maxEntries?: number; maxBytes?: number }): void {
  if (opts.maxEntries != null) maxEntries = Math.max(1, opts.maxEntries);
  if (opts.maxBytes != null) maxBytes = Math.max(1024 * 1024, opts.maxBytes);
  evictIfNeeded();
}

export function getImageLoadCacheStats(): {
  entries: number;
  totalBytes: number;
  maxEntries: number;
  maxBytes: number;
} {
  return {
    entries: slots.length,
    totalBytes: totalBytes(),
    maxEntries,
    maxBytes,
  };
}
