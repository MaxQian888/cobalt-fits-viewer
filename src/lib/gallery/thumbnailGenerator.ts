/**
 * 单文件缩略图重新生成 — 纯函数，不依赖 React hooks
 * 读取设置从 useSettingsStore.getState()，可在任何上下文中调用
 */

import { File } from "expo-file-system";
import {
  saveThumbnailFromRGBA,
  saveThumbnailFromVideo,
  type ThumbnailPolicyOverrides,
} from "./thumbnailWorkflow";
import { useSettingsStore } from "../../stores/app/useSettingsStore";
import type { FitsMetadata } from "../fits/types";
import { parseImageBuffer } from "../import/imageParsePipeline";
import { downsamplePixels } from "../converter/formatConverter";
import {
  downsampleRgbChannels,
  renderScientificLuminanceRgba,
  renderTrueColorFromRgbChannels,
} from "../viewer/rendering";
import { LOG_TAGS, Logger } from "../logger";

/**
 * 缩略图生成失败原因分类：
 * - ok: 成功
 * - skipped: 类型不支持缩略图（如音频）
 * - corrupt: 文件解析/编码失败，重试大概率仍失败
 * - io: 读取等瞬时错误，短冷却后可重试
 */
export type ThumbnailFailureReason = "ok" | "skipped" | "corrupt" | "io";

export interface RegenerateThumbnailResult {
  fileId: string;
  uri: string | null;
  reason: ThumbnailFailureReason;
}

/**
 * 为单个文件重新生成缩略图。
 * 自动从 useSettingsStore 读取所需设置（thumbnailSize、thumbnailQuality 等）。
 * 渲染前先将像素降采样到缩略图尺寸，避免全分辨率 stretch/colormap 的无谓开销。
 * @returns { fileId, uri, reason } — uri 为 null 表示跳过或失败
 */
export async function regenerateFileThumbnail(
  file: FitsMetadata,
  policyOverrides: ThumbnailPolicyOverrides = {},
): Promise<RegenerateThumbnailResult> {
  const {
    thumbnailSize,
    thumbnailQuality,
    videoThumbnailTimeMs,
    defaultStretch,
    defaultColormap,
    defaultBlackPoint,
    defaultWhitePoint,
    defaultGamma,
  } = useSettingsStore.getState();

  try {
    const source = new File(file.filepath);
    if (!source.exists) {
      return { fileId: file.id, uri: null, reason: "io" };
    }

    const tryVideo = async () => {
      return saveThumbnailFromVideo(
        file.id,
        file.filepath,
        file.thumbnailAtMs ?? videoThumbnailTimeMs,
        {
          thumbnailSize,
          thumbnailQuality,
          videoThumbnailTimeMs,
          ...policyOverrides,
        },
      );
    };

    if (file.sourceType === "video") {
      try {
        const uri = await tryVideo();
        return { fileId: file.id, uri, reason: uri ? "ok" : "io" };
      } catch (error) {
        Logger.warn(LOG_TAGS.Thumbnail, `Video thumbnail failed for ${file.id}`, error);
        return { fileId: file.id, uri: null, reason: "io" };
      }
    }

    if (file.sourceType === "audio") {
      return { fileId: file.id, uri: null, reason: "skipped" };
    }

    let buffer: ArrayBuffer;
    try {
      buffer = await source.arrayBuffer();
    } catch (error) {
      Logger.warn(LOG_TAGS.Thumbnail, `Failed to read source for ${file.id}`, error);
      return { fileId: file.id, uri: null, reason: "io" };
    }

    let parsed: Awaited<ReturnType<typeof parseImageBuffer>>;
    try {
      parsed = await parseImageBuffer({
        buffer,
        filename: file.filename,
        filepath: file.filepath,
        fileSize: file.fileSize,
      });
    } catch (error) {
      Logger.warn(LOG_TAGS.Thumbnail, `Failed to parse ${file.id} for thumbnail`, error);
      return { fileId: file.id, uri: null, reason: "corrupt" };
    }

    if (!parsed.dimensions || parsed.dimensions.width <= 0 || parsed.dimensions.height <= 0) {
      return { fileId: file.id, uri: null, reason: "corrupt" };
    }

    let uri: string | null = null;
    if (parsed.sourceType === "fits") {
      if (parsed.rgbChannels) {
        // Downsample channels before stretch/render: thumbnails never need full resolution.
        const down = downsampleRgbChannels(
          parsed.rgbChannels,
          parsed.dimensions.width,
          parsed.dimensions.height,
          thumbnailSize,
        );
        const rgba = renderTrueColorFromRgbChannels({
          channels: down.channels,
          width: down.width,
          height: down.height,
          sourceType: "fits",
          stretch: defaultStretch,
          blackPoint: defaultBlackPoint,
          whitePoint: defaultWhitePoint,
          gamma: defaultGamma,
          outputBlack: 0,
          outputWhite: 1,
          brightness: 0,
          contrast: 1,
          mtfMidtone: 0.5,
          curvePreset: "linear",
        });
        uri = saveThumbnailFromRGBA(file.id, rgba, down.width, down.height, {
          thumbnailSize,
          thumbnailQuality,
          ...policyOverrides,
        });
      } else if (parsed.pixels) {
        const down = downsamplePixels(
          parsed.pixels,
          parsed.dimensions.width,
          parsed.dimensions.height,
          thumbnailSize,
        );
        const rendered = renderScientificLuminanceRgba({
          pixels: down.pixels,
          width: down.width,
          height: down.height,
          stretch: defaultStretch,
          colormap: defaultColormap,
          blackPoint: defaultBlackPoint,
          whitePoint: defaultWhitePoint,
          gamma: defaultGamma,
          outputBlack: 0,
          outputWhite: 1,
          brightness: 0,
          contrast: 1,
          mtfMidtone: 0.5,
          curvePreset: "linear",
          pipeline: { profile: "standard" },
          mode: "full",
        });
        uri = saveThumbnailFromRGBA(file.id, rendered.rgbaData, down.width, down.height, {
          thumbnailSize,
          thumbnailQuality,
          ...policyOverrides,
        });
      } else {
        return { fileId: file.id, uri: null, reason: "corrupt" };
      }
    } else if (parsed.rgba) {
      const rgba = new Uint8ClampedArray(
        parsed.rgba.buffer,
        parsed.rgba.byteOffset,
        parsed.rgba.byteLength,
      );
      uri = saveThumbnailFromRGBA(
        file.id,
        rgba,
        parsed.dimensions.width,
        parsed.dimensions.height,
        {
          thumbnailSize,
          thumbnailQuality,
          ...policyOverrides,
        },
      );
    }

    return { fileId: file.id, uri, reason: uri ? "ok" : "corrupt" };
  } catch (error) {
    Logger.warn(LOG_TAGS.Thumbnail, `Thumbnail regeneration failed for ${file.id}`, error);
    return { fileId: file.id, uri: null, reason: "io" };
  }
}
