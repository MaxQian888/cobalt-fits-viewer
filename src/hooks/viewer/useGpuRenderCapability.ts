/**
 * GPU 渲染能力检测
 *
 * 仅当原生平台且两个 RuntimeEffect 都能编译时启用 GPU 路径；
 * 否则 viewer 回退到现有的 JS 渲染管线。
 * web（CanvasKit）暂保持 JS 路径，待浮点纹理行为验证后再放开。
 */

import { useMemo } from "react";
import { Platform } from "react-native";
import { getLuminanceEffect, getTrueColorEffect } from "../../lib/viewer/gpu/shaders";

let cachedSupport: boolean | null = null;

export function isGpuRenderSupported(): boolean {
  if (cachedSupport !== null) return cachedSupport;
  if (Platform.OS === "web") {
    cachedSupport = false;
    return cachedSupport;
  }
  cachedSupport = getLuminanceEffect() !== null && getTrueColorEffect() !== null;
  return cachedSupport;
}

/** 仅供测试：重置缓存。 */
export function resetGpuRenderSupportForTests(): void {
  cachedSupport = null;
}

export function useGpuRenderCapability(): boolean {
  return useMemo(() => isGpuRenderSupported(), []);
}
