/**
 * 开发期 GPU↔CPU 渲染一致性自检（每张图跑一次）
 *
 * 仅在 __DEV__ 下运行：GPU 亮度路径激活后，离屏渲染着色器并与 fitsToRGBA 对比，
 * 把偏差报告交给 onReport（viewer 用 toast 展示）。生产构建是 no-op。
 */

import { useEffect, useRef } from "react";
import { verifyGpuLuminanceParity, type GpuParityReport } from "../../lib/viewer/gpu/parityCheck";
import { LOG_TAGS, Logger } from "../../lib/logger";
import type {
  ColormapType,
  ProcessingAlgorithmProfile,
  StretchParams,
  StretchType,
  ViewerCurvePreset,
} from "../../lib/fits/types";

export function useGpuParitySelfCheck(params: {
  enabled: boolean;
  fileId: string | null | undefined;
  pixels: Float32Array | null;
  width: number;
  height: number;
  stretch: StretchType;
  stretchParams?: StretchParams;
  colormap: ColormapType;
  blackPoint?: number;
  whitePoint?: number;
  gamma?: number;
  outputBlack?: number;
  outputWhite?: number;
  brightness?: number;
  contrast?: number;
  mtfMidtone?: number;
  curvePreset?: ViewerCurvePreset;
  profile?: ProcessingAlgorithmProfile;
  onReport?: (report: GpuParityReport) => void;
}): void {
  const {
    enabled,
    fileId,
    pixels,
    width,
    height,
    stretch,
    stretchParams,
    colormap,
    blackPoint,
    whitePoint,
    gamma,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
    profile,
    onReport,
  } = params;

  const checkedFileIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!__DEV__) return;
    if (!enabled || !fileId || !pixels || width <= 0 || height <= 0) return;
    if (checkedFileIdRef.current === fileId) return;
    checkedFileIdRef.current = fileId;

    const report = verifyGpuLuminanceParity({
      pixels,
      width,
      height,
      stretch,
      stretchParams,
      colormap,
      blackPoint,
      whitePoint,
      gamma,
      outputBlack,
      outputWhite,
      brightness,
      contrast,
      mtfMidtone,
      curvePreset,
      profile,
    });

    if (report.reason) {
      Logger.warn(LOG_TAGS.Viewer, `GPU parity check skipped: ${report.reason}`, report);
    } else if (report.ok) {
      Logger.info(LOG_TAGS.Viewer, "GPU parity check PASS", report);
    } else {
      Logger.error(LOG_TAGS.Viewer, "GPU parity check FAIL", report);
    }
    onReport?.(report);
  }, [
    enabled,
    fileId,
    pixels,
    width,
    height,
    stretch,
    stretchParams,
    colormap,
    blackPoint,
    whitePoint,
    gamma,
    outputBlack,
    outputWhite,
    brightness,
    contrast,
    mtfMidtone,
    curvePreset,
    profile,
    onReport,
  ]);
}
