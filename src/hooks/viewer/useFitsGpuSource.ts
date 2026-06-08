/**
 * Float32 像素 → RGBA_F16 SkImage（GPU 数据纹理）
 *
 * 每张图只打包/上传一次（按像素数组身份 memoize），滑块变化不会触发重建 ——
 * bp/wp/stretch 等全部在 LUT（useToneLutImage）里处理。
 * SkImage 不进入 LRU 缓存，随组件卸载由 GC/Skia 回收。
 */

import { useMemo } from "react";
import { AlphaType, ColorType, Skia, type SkImage } from "@shopify/react-native-skia";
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

export interface FitsGpuSource {
  dataImage: SkImage;
  /** 纹理归一化域（lutBuilder 的 rawMin/rawMax 必须与之一致） */
  rawMin: number;
  rawMax: number;
  width: number;
  height: number;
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

export function useFitsGpuSource(params: {
  enabled: boolean;
  mode: GpuRenderMode;
  pixels: Float32Array | null;
  rgbChannels: ViewerRgbChannels | null;
  width: number;
  height: number;
}): FitsGpuSource | null {
  const { enabled, mode, pixels, rgbChannels, width, height } = params;

  return useMemo(() => {
    if (!enabled || width <= 0 || height <= 0) return null;

    if (mode === "true-color") {
      if (!rgbChannels) return null;
      const n = Math.min(rgbChannels.r.length, rgbChannels.g.length, rgbChannels.b.length);
      if (n < width * height) return null;
      // Extent comes from the full-resolution channels so bp/wp stats (computed
      // on full-res in useToneLutImage) and the texture domain stay consistent.
      const [rawMin, rawMax] = computeRgbChannelsExtent(rgbChannels);
      const down = downsampleRgbChannels(rgbChannels, width, height, GPU_MAX_TEXTURE_DIM);
      const packed = packRgbChannelsToF16Rgba(down.channels, rawMin, rawMax);
      const dataImage = makeF16Image(packed, down.width, down.height);
      if (!dataImage) return null;
      return { dataImage, rawMin, rawMax, width: down.width, height: down.height };
    }

    if (!pixels || pixels.length < width * height) return null;
    const [rawMin, rawMax] = getExtent(pixels);
    const down = downsamplePixels(pixels, width, height, GPU_MAX_TEXTURE_DIM);
    const packed = packLuminanceToF16Rgba(down.pixels, rawMin, rawMax);
    const dataImage = makeF16Image(packed, down.width, down.height);
    if (!dataImage) return null;
    return { dataImage, rawMin, rawMax, width: down.width, height: down.height };
  }, [enabled, mode, pixels, rgbChannels, width, height]);
}
