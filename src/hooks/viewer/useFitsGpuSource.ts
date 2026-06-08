/**
 * Float32 像素 → RGBA_F16 SkImage（GPU 数据纹理）
 *
 * 渐进式上传：先同步构建一张低分辨率（PREVIEW_TEXTURE_DIM）纹理供首屏秒出，
 * 再在交互空闲后构建全分辨率（GPU_MAX_TEXTURE_DIM 封顶）纹理并替换。两张纹理
 * 共用同一 rawMin/rawMax 归一化域，LUT 不变，切换对用户不可见。
 * 滑块变化不触发任何重建 —— bp/wp/stretch 全部在 LUT（useToneLutImage）里处理。
 * SkImage 不进入 LRU 缓存，随组件卸载由 GC/Skia 回收。
 */

import { useEffect, useMemo, useState } from "react";
import { AlphaType, ColorType, Skia, type SkImage } from "@shopify/react-native-skia";
import { InteractionManager } from "../../lib/utils/interactionManager";
import { getExtent } from "../../lib/converter/stretchAlgorithms";
import { downsamplePixels } from "../../lib/converter/formatConverter";
import { downsampleRgbChannels } from "../../lib/viewer/rendering";
import {
  computeRgbChannelsExtent,
  packLuminanceToF16Rgba,
  packRgbChannelsToF16Rgba,
  GPU_MAX_TEXTURE_DIM,
} from "../../lib/viewer/gpu/floatTexture";
import type { ViewerRgbChannels } from "../../lib/viewer/renderMode";
import { LOG_TAGS, Logger } from "../../lib/logger";

export type GpuRenderMode = "luminance" | "true-color";

// 首屏低分辨率纹理最长边：1024² ≈ 1M 像素，F16 打包亚十毫秒级，秒出。
const PREVIEW_TEXTURE_DIM = 1024;

export interface FitsGpuSource {
  dataImage: SkImage;
  /** 纹理归一化域（lutBuilder 的 rawMin/rawMax 必须与之一致） */
  rawMin: number;
  rawMax: number;
  width: number;
  height: number;
  /** 当前是否仍是低分辨率预览纹理（全分辨率尚未就绪） */
  isPreview: boolean;
}

function makeF16Image(packed: Uint16Array, width: number, height: number): SkImage | null {
  try {
    const data = Skia.Data.fromBytes(
      new Uint8Array(packed.buffer, packed.byteOffset, packed.byteLength),
    );
    return Skia.Image.MakeImage(
      {
        width,
        height,
        alphaType: AlphaType.Unpremul,
        colorType: ColorType.RGBA_F16,
      },
      data,
      width * 8,
    );
  } catch (error) {
    Logger.warn(LOG_TAGS.Viewer, "useFitsGpuSource: RGBA_F16 MakeImage failed", error);
    return null;
  }
}

interface GpuSourceBase {
  previewImage: SkImage;
  rawMin: number;
  rawMax: number;
  fullWidth: number;
  fullHeight: number;
  /** 全分辨率纹理是否比预览更大（需要二次升级构建） */
  needsFull: boolean;
  buildFull: () => SkImage | null;
}

export function useFitsGpuSource(params: {
  enabled: boolean;
  mode: GpuRenderMode;
  pixels: Float32Array | null;
  rgbChannels: ViewerRgbChannels | null;
  width: number;
  height: number;
}): FitsGpuSource | null {
  const { enabled, mode, pixels, rgbChannels, width, height } = params;
  const [fullImage, setFullImage] = useState<SkImage | null>(null);

  // Stage 1: build the low-res preview synchronously so the first frame paints
  // immediately. Extent is computed on full-res data so the LUT domain matches
  // the eventual full texture and the bp/wp stats in useToneLutImage.
  const base = useMemo<GpuSourceBase | null>(() => {
    if (!enabled || width <= 0 || height <= 0) return null;
    const longest = Math.max(width, height);
    const needsFull = longest > PREVIEW_TEXTURE_DIM;

    if (mode === "true-color") {
      if (!rgbChannels) return null;
      const n = Math.min(rgbChannels.r.length, rgbChannels.g.length, rgbChannels.b.length);
      if (n < width * height) return null;
      const [rawMin, rawMax] = computeRgbChannelsExtent(rgbChannels);
      const preview = downsampleRgbChannels(rgbChannels, width, height, PREVIEW_TEXTURE_DIM);
      const previewImage = makeF16Image(
        packRgbChannelsToF16Rgba(preview.channels, rawMin, rawMax),
        preview.width,
        preview.height,
      );
      if (!previewImage) return null;
      const full = downsampleRgbChannels(rgbChannels, width, height, GPU_MAX_TEXTURE_DIM);
      return {
        previewImage,
        rawMin,
        rawMax,
        fullWidth: full.width,
        fullHeight: full.height,
        needsFull,
        buildFull: () =>
          makeF16Image(
            packRgbChannelsToF16Rgba(full.channels, rawMin, rawMax),
            full.width,
            full.height,
          ),
      };
    }

    if (!pixels || pixels.length < width * height) return null;
    const [rawMin, rawMax] = getExtent(pixels);
    const preview = downsamplePixels(pixels, width, height, PREVIEW_TEXTURE_DIM);
    const previewImage = makeF16Image(
      packLuminanceToF16Rgba(preview.pixels, rawMin, rawMax),
      preview.width,
      preview.height,
    );
    if (!previewImage) return null;
    const full = downsamplePixels(pixels, width, height, GPU_MAX_TEXTURE_DIM);
    return {
      previewImage,
      rawMin,
      rawMax,
      fullWidth: full.width,
      fullHeight: full.height,
      needsFull,
      buildFull: () =>
        makeF16Image(packLuminanceToF16Rgba(full.pixels, rawMin, rawMax), full.width, full.height),
    };
  }, [enabled, mode, pixels, rgbChannels, width, height]);

  // Stage 2: build the full-resolution texture after interactions so the
  // preview frame paints first. Skipped when the preview already covers the
  // full target (small images).
  useEffect(() => {
    setFullImage(null);
    if (!base || !base.needsFull) return;
    let cancelled = false;
    const handle = InteractionManager.runAfterInteractions(() => {
      if (cancelled) return;
      const img = base.buildFull();
      if (!cancelled && img) setFullImage(img);
    });
    return () => {
      cancelled = true;
      (handle as { cancel?: () => void }).cancel?.();
    };
  }, [base]);

  return useMemo(() => {
    if (!base) return null;
    const dataImage = fullImage ?? base.previewImage;
    return {
      dataImage,
      rawMin: base.rawMin,
      rawMax: base.rawMax,
      width: base.fullWidth,
      height: base.fullHeight,
      isPreview: !fullImage && base.needsFull,
    };
  }, [base, fullImage]);
}
