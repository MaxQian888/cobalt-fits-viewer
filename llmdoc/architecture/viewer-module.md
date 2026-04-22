# Viewer Module Architecture

## 1. Identity

- **What it is:** GPU-accelerated FITS image rendering system with interactive controls, overlays, and multi-HDU support.
- **Purpose:** Transforms raw astronomical pixel data into displayable images with professional-grade stretch, colormap, and annotation capabilities.

## 2. Core Components

### Main Screen

- `src/app/viewer/[id].tsx` (`ViewerDetailScreen`) — Orchestrates the complete viewer experience: file loading, image processing, gesture handling, and overlay rendering.

### Rendering Layer

- `src/components/fits/FitsCanvas.tsx` — Core GPU canvas using `@shopify/react-native-skia` `ImageShader`. Implements pan, pinch-zoom, double-tap zoom, and tap/long-press gestures via `react-native-gesture-handler`.
- `src/components/fits/ZoomControls.tsx` — On-screen zoom buttons (in, out, fit, 1:1).

### Control Panel

- `src/components/fits/ViewerControlPanel.tsx` — Settings accordion with histogram/levels, stretch, colormap, brightness, contrast, overlays, and HDU navigation.
- `src/components/fits/HistogramLevels.tsx` — Interactive histogram with draggable black/white point handles.
- `src/components/fits/ViewerToolbar.tsx` — Top toolbar with navigation, filename, astrometry button, controls toggle, and fullscreen.

### Overlays

- `src/components/fits/PixelInspector.tsx` — Overlay showing x, y coordinates, pixel value, and RA/Dec from WCS.
- `src/components/fits/Minimap.tsx` — Thumbnail overview with viewport position indicator.
- `src/components/fits/StatsOverlay.tsx` — Image statistics (min, max, mean, median, stddev).

### Processing Hooks

- `src/hooks/viewer/useFitsFile.ts` — FITS file loading hook; returns metadata, headers, pixels, dimensions, and loading state.
- `src/hooks/viewer/useImageProcessing.ts` — Converts `Float32Array` to RGBA with stretch/colormap. Supports chunked processing for large images.
- `src/hooks/viewer/useSkImage.ts` — Creates Skia `SkImage` from processed RGBA data.
- `src/hooks/viewer/useViewerHotkeys.ts` — Web keyboard shortcuts (+/- zoom, g/c/m/p toggles, arrow pan).

### Transform Utilities

- `src/lib/viewer/transform.ts` — Pan/zoom math with bounds checking (`computeFitGeometry`, `zoomAroundPoint`, `screenToSourcePixel`).

## 3. Execution Flow

### Image Display Pipeline

1. **File selection:** User selects FITS file from Files or Gallery tab.
2. **Loading:** `useFitsFile` parses the FITS file and returns metadata + `Float32Array` pixels.
3. **Processing:** `useImageProcessing` applies stretch algorithm and colormap, producing `Uint8ClampedArray` RGBA.
4. **Skia upload:** `useSkImage` creates an `SkImage` from the RGBA buffer.
5. **Rendering:** `FitsCanvas` draws the image via `ImageShader` with pan/zoom transform.
6. **Interaction:** Gesture handlers update transform state; overlays read from processed pixels.

### Progressive Rendering

1. **Preview:** Fast low-quality processing for immediate display.
2. **Full quality:** Chunked processing for large images to avoid UI blocking.

## 4. Design Rationale

- **GPU rendering:** `@shopify/react-native-skia` provides smooth pan/zoom at high resolution without pixelation.
- **Chunked processing:** Prevents UI jank when processing multi-megapixel astronomical images.
- **State centralization:** `useViewerStore` holds all display parameters so controls and canvas stay synchronized.
- **Progressive quality:** Users see a preview immediately while full-quality processing completes in the background.

## 5. Source of Truth

- **Viewer screen:** `src/app/viewer/[id].tsx`
- **Canvas:** `src/components/fits/FitsCanvas.tsx`
- **Processing:** `src/hooks/viewer/useImageProcessing.ts`
- **Transforms:** `src/lib/viewer/transform.ts`
- **Store:** `src/stores/viewer/useViewerStore.ts`

## See Also

- [FITS Module](fits-module.md) — Parsing layer that feeds pixel data to the viewer
- [Core Viewing Architecture](core-viewing-architecture.md) — End-to-end viewing pipeline
- [How to View a FITS Image](../how-to/view-fits-image.md) — User guide for the viewer
