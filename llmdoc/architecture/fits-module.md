# FITS Module Architecture

## 1. Identity

- **What it is:** Core module for FITS (Flexible Image Transport System) file parsing, metadata extraction, header manipulation, and writing.
- **Purpose:** Enables the application to load, inspect, and produce FITS files — the standard format for astronomical imaging data.

## 2. Core Components

### Parser (`src/lib/fits/parser.ts`)

- `loadFitsFromBufferAuto(buffer)` — Main entry point; transparently handles `.fits.gz` compression.
- `loadFitsFromBuffer(buffer)` — Raw FITS loading without auto-decompression.
- `extractMetadata(fits, file)` — Extracts observation, instrument, and coordinate metadata from headers.
- `getImagePixels(fits, hduIndex?, frame?)` — Returns pixel data as `Float32Array`.
- `getImageDimensions(fits)` — Returns `{ width, height, depth, isDataCube }`.
- `getHeaderKeywords(fits, hduIndex?)` / `getHeaderValue(fits, key, hduIndex?)` — Header inspection.
- `getHDUList(fits)` — Lists all HDUs in the file.

### Writer (`src/lib/fits/writer.ts`)

- `writeFitsImage(options)` — Writes FITS files with proper header cards, `END`, and 2880-byte block padding.
- Supports `mono2d`, `rgbCube3d`, and `monoCube3d` data layouts.

### Header Writer (`src/lib/fits/headerWriter.ts`)

- `writeHeaderKeywords(header, keywords)` — In-place header keyword injection.

### Compression (`src/lib/fits/compression.ts`)

- `gzipFitsBytes(bytes)` / `gunzipFitsBytes(bytes)` — GZIP wrapper using `pako`.
- `isGzipFitsBytes(bytes)` — Detection.
- `normalizeFitsCompression(source, target)` — Normalizes to requested compression.

### Types (`src/lib/fits/types.ts`)

Central type definitions used across the entire application:

- `StretchType` — 8 stretch algorithms.
- `ColormapType` — 16 colormaps.
- `BuiltinFrameType` / `FrameType` — Frame classification.
- `FitsMetadata` — Complete file metadata structure.
- `ViewerState` — Viewer display parameters.
- `Target`, `ObservationSession`, `Album` — Cross-module data models.

## 3. Execution Flow

### FITS Loading Pipeline

1. **Source:** File is read as `ArrayBuffer` from filesystem or network.
2. **Auto-decompression:** `loadFitsFromBufferAuto` detects and decompresses `.fits.gz`.
3. **Parsing:** `fitsjs-ng` parses the binary structure into a JavaScript FITS object.
4. **Metadata extraction:** `extractMetadata` reads standard keywords (`OBJECT`, `DATE-OBS`, `EXPTIME`, `FILTER`, etc.).
5. **Pixel extraction:** `getImagePixels` applies `BSCALE`/`BZERO` and returns `Float32Array`.
6. **Display:** Pixels flow to `useImageProcessing` → `FitsCanvas` (Skia rendering).

### FITS Writing Pipeline

1. **Input:** `FitsWriteOptions` with image data, headers, and format preferences.
2. **Header construction:** `writeFitsImage` builds header cards from metadata.
3. **Data serialization:** Pixel data is serialized to big-endian 2880-byte blocks.
4. **Output:** `Uint8Array` ready for file system write or export.

## 4. Design Rationale

- **Auto-decompression:** `loadFitsFromBufferAuto` is the preferred entry point because gzip-compressed FITS is common in astrophotography archives.
- **Centralized types:** `types.ts` is the single source of truth for data models shared across modules. Changes here have wide impact and require careful review.
- **Big-endian serialization:** FITS standard mandates big-endian byte order; the writer handles this transparently.

## 5. Source of Truth

- **Parser:** `src/lib/fits/parser.ts`
- **Writer:** `src/lib/fits/writer.ts`
- **Compression:** `src/lib/fits/compression.ts`
- **Types:** `src/lib/fits/types.ts`
- **Tests:** `src/lib/fits/__tests__/parser.test.ts`, `writer.test.ts`, `compression.test.ts`
- **FITS Standard:** <https://fits.gsfc.nasa.gov/fits_standard.html>

## See Also

- [Viewer Module](viewer-module.md) — Rendering layer that consumes parsed FITS data
- [Core Viewing Architecture](core-viewing-architecture.md) — End-to-end viewing pipeline
- [FITS Data Models](../reference/fits-data-models.md) — Complete type reference
- [How to Add a FITS Feature](../how-to/add-fits-feature.md) — Extending FITS capabilities
