/**
 * GPU 渲染 SkSL shader
 *
 * shader 刻意保持极简：所有色调数学（stretch/gamma/levels/tone/colormap）
 * 都在 JS 侧烘焙进 LUT（lutBuilder.ts），shader 只做一次 LUT 采样。
 * 这样既避免在 SkSL 中实现 asinh/MTF 等函数，又保证与 CPU 路径逐像素一致。
 *
 * 子 shader 约定（按声明顺序传入）：
 * - dataTex: RGBA_F16 数据纹理（floatTexture.ts 打包，值域 [0,1]）
 * - lutTex:  GPU_LUT_SIZE×1 RGBA_8888 LUT（lutBuilder.ts 烘焙，nearest 采样）
 */

import { Skia, type SkRuntimeEffect } from "@shopify/react-native-skia";
import { LOG_TAGS, Logger } from "../../logger";
import { GPU_LUT_SIZE } from "./lutBuilder";

const LUT_MAX = GPU_LUT_SIZE - 1;

/** 亮度模式：R 通道 → 全色调 LUT（含 colormap）。 */
export const LUMINANCE_SKSL = `
uniform shader dataTex;
uniform shader lutTex;

half4 main(float2 xy) {
  float v = clamp(float(dataTex.eval(xy).r), 0.0, 1.0);
  half4 c = lutTex.eval(float2(v * ${LUT_MAX}.0 + 0.5, 0.5));
  return half4(c.rgb, 1.0);
}
`;

/** True-color 模式：R/G/B 分别经过灰度传递 LUT，无 colormap。 */
export const TRUE_COLOR_SKSL = `
uniform shader dataTex;
uniform shader lutTex;

half4 main(float2 xy) {
  half4 d = dataTex.eval(xy);
  float rx = clamp(float(d.r), 0.0, 1.0) * ${LUT_MAX}.0 + 0.5;
  float gx = clamp(float(d.g), 0.0, 1.0) * ${LUT_MAX}.0 + 0.5;
  float bx = clamp(float(d.b), 0.0, 1.0) * ${LUT_MAX}.0 + 0.5;
  half r = lutTex.eval(float2(rx, 0.5)).r;
  half g = lutTex.eval(float2(gx, 0.5)).r;
  half b = lutTex.eval(float2(bx, 0.5)).r;
  return half4(r, g, b, 1.0);
}
`;

// undefined = 尚未尝试编译；null = 编译失败（回退 CPU 路径）。
let luminanceEffect: SkRuntimeEffect | null | undefined;
let trueColorEffect: SkRuntimeEffect | null | undefined;

function compile(source: string, label: string): SkRuntimeEffect | null {
  try {
    const effect = Skia.RuntimeEffect.Make(source);
    if (!effect) {
      Logger.warn(LOG_TAGS.Viewer, `GPU shader compile failed: ${label}`);
    }
    return effect ?? null;
  } catch (error) {
    Logger.warn(LOG_TAGS.Viewer, `GPU shader compile threw: ${label}`, error);
    return null;
  }
}

export function getLuminanceEffect(): SkRuntimeEffect | null {
  if (luminanceEffect === undefined) {
    luminanceEffect = compile(LUMINANCE_SKSL, "luminance");
  }
  return luminanceEffect;
}

export function getTrueColorEffect(): SkRuntimeEffect | null {
  if (trueColorEffect === undefined) {
    trueColorEffect = compile(TRUE_COLOR_SKSL, "true-color");
  }
  return trueColorEffect;
}

/** 仅供测试：重置编译缓存。 */
export function resetGpuShaderCacheForTests(): void {
  luminanceEffect = undefined;
  trueColorEffect = undefined;
}
