import type { ImageSourceType } from "../import/fileFormat";

export type ViewerRenderMode = "scientific-luminance" | "true-color";

export type ViewerRenderSourceType = Extract<ImageSourceType, "fits" | "raster">;

export interface ViewerRgbChannels {
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

export function hasRgbData(input: {
  rgbChannels?: ViewerRgbChannels | null;
  rgba?: Uint8Array | Uint8ClampedArray | null;
}): boolean {
  return (
    !!input.rgbChannels ||
    (input.rgba != null && input.rgba.byteLength >= 4 && input.rgba.byteLength % 4 === 0)
  );
}

export function getSupportedViewerRenderModes(input: {
  rgbChannels?: ViewerRgbChannels | null;
  rgba?: Uint8Array | Uint8ClampedArray | null;
}): ViewerRenderMode[] {
  return hasRgbData(input) ? ["scientific-luminance", "true-color"] : ["scientific-luminance"];
}

export function getDefaultViewerRenderMode(input: {
  sourceType?: ViewerRenderSourceType | null;
  rgbChannels?: ViewerRgbChannels | null;
  rgba?: Uint8Array | Uint8ClampedArray | null;
}): ViewerRenderMode {
  const supported = getSupportedViewerRenderModes(input);
  if (supported.length === 1) return supported[0];

  // Raster: show true color by default.
  if (input.sourceType === "raster") return "true-color";

  // Scientific: default to luminance unless this is an RGB cube (channels present).
  if (input.sourceType === "fits" && input.rgbChannels) return "true-color";

  return "scientific-luminance";
}

export function clampViewerRenderMode(
  preferred: ViewerRenderMode | null | undefined,
  input: {
    sourceType?: ViewerRenderSourceType | null;
    rgbChannels?: ViewerRgbChannels | null;
    rgba?: Uint8Array | Uint8ClampedArray | null;
  },
): ViewerRenderMode {
  const supported = getSupportedViewerRenderModes(input);
  if (preferred && supported.includes(preferred)) return preferred;
  return getDefaultViewerRenderMode(input);
}
