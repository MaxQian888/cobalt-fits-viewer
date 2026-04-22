import { Platform } from "react-native";
import { createVideoPlayer } from "expo-video";
import * as VideoThumbnails from "expo-video-thumbnails";

/**
 * SDK 56 prep seam:
 * `expo-video-thumbnails` is deprecated in Expo SDK 55 docs and scheduled for removal in SDK 56.
 * The app still persists thumbnail file URIs in multiple workflows, so we isolate the current
 * implementation here before switching the backend to `expo-video.generateThumbnailsAsync`.
 */

export interface GenerateVideoThumbnailOptions {
  timeMs: number;
  quality?: number;
  headers?: Record<string, string>;
  backend?: VideoThumbnailBackend;
  maxWidth?: number;
  maxHeight?: number;
}

export type VideoThumbnailBackend = "expo-video-thumbnails" | "expo-video";

export interface FileBackedVideoThumbnail {
  kind: "file";
  uri: string;
  width: number;
  height: number;
  backend: "expo-video-thumbnails";
}

export interface NativeRefVideoThumbnail {
  kind: "native-ref";
  image: unknown;
  width: number;
  height: number;
  requestedTimeSec: number;
  actualTimeSec: number;
  backend: "expo-video";
}

export type GeneratedVideoThumbnail = FileBackedVideoThumbnail | NativeRefVideoThumbnail;

export async function generateVideoThumbnailAsync(
  sourceUri: string,
  options: GenerateVideoThumbnailOptions,
): Promise<GeneratedVideoThumbnail> {
  if (Platform.OS === "web") {
    throw new Error("video_thumbnail_unsupported_on_web");
  }

  if (options.backend === "expo-video") {
    const player = createVideoPlayer({
      uri: sourceUri,
      headers: options.headers,
    });
    try {
      const [result] = await player.generateThumbnailsAsync(options.timeMs / 1000, {
        maxWidth: options.maxWidth,
        maxHeight: options.maxHeight,
      });

      return {
        kind: "native-ref",
        image: result,
        width: result.width,
        height: result.height,
        requestedTimeSec: result.requestedTime,
        actualTimeSec: result.actualTime,
        backend: "expo-video",
      };
    } finally {
      player.release();
    }
  }

  const result = await VideoThumbnails.getThumbnailAsync(sourceUri, {
    time: options.timeMs,
    quality: options.quality,
    headers: options.headers,
  });

  return {
    kind: "file",
    uri: result.uri,
    width: result.width,
    height: result.height,
    backend: "expo-video-thumbnails",
  };
}

export function getPersistableVideoThumbnailUri(result: GeneratedVideoThumbnail): string | null {
  if (result.kind === "file") {
    return result.uri;
  }
  return null;
}

export async function persistGeneratedVideoThumbnailAsync(
  result: GeneratedVideoThumbnail,
  options: { quality?: number } = {},
): Promise<string> {
  if (result.kind === "file") {
    return result.uri;
  }

  const { ImageManipulator, SaveFormat } =
    require("expo-image-manipulator") as typeof import("expo-image-manipulator");
  const context = ImageManipulator.manipulate(
    result.image as Parameters<typeof ImageManipulator.manipulate>[0],
  );
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: options.quality ?? 0.8,
  });
  return saved.uri;
}
