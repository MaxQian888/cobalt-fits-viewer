# Data Models Reference

This document provides a consolidated reference for all core data models in Cobalt FITS Viewer. For FITS-specific types, see [FITS Data Models](fits-data-models.md). For observation-specific types, see [Observation Data Models](observation-data-models.md).

## Core Entities

### FitsMetadata

Central metadata for any imported astronomical image file.

| Field              | Type              | Description                                                       |
| ------------------ | ----------------- | ----------------------------------------------------------------- |
| `id`               | `string`          | Unique identifier (UUID)                                          |
| `filename`         | `string`          | Original filename                                                 |
| `filepath`         | `string`          | Storage path                                                      |
| `fileSize`         | `number`          | Size in bytes                                                     |
| `importDate`       | `number`          | Unix timestamp                                                    |
| `lastViewed?`      | `number`          | Unix timestamp                                                    |
| `bitpix?`          | `number`          | BITPIX header value                                               |
| `naxis?`           | `number`          | Number of axes                                                    |
| `naxis1?`          | `number`          | Width                                                             |
| `naxis2?`          | `number`          | Height                                                            |
| `naxis3?`          | `number`          | Depth (for cubes)                                                 |
| `frameType`        | `FrameType`       | `light`, `dark`, `flat`, `bias`, `darkflat`, `unknown`, or custom |
| `frameTypeSource?` | `FrameTypeSource` | How the type was determined                                       |
| `object?`          | `string`          | Target object name                                                |
| `dateObs?`         | `string`          | Observation date (ISO)                                            |
| `exptime?`         | `number`          | Exposure time in seconds                                          |
| `filter?`          | `string`          | Optical filter                                                    |
| `instrument?`      | `string`          | Camera/instrument                                                 |
| `telescope?`       | `string`          | Telescope                                                         |
| `ra?`              | `number`          | Right ascension (decimal degrees)                                 |
| `dec?`             | `number`          | Declination (decimal degrees)                                     |
| `airmass?`         | `number`          | Airmass                                                           |
| `detector?`        | `string`          | Detector model                                                    |
| `gain?`            | `number`          | Gain (e-/ADU)                                                     |
| `ccdTemp?`         | `number`          | CCD temperature (°C)                                              |
| `isFavorite`       | `boolean`         | Starred status                                                    |
| `tags`             | `string[]`        | User tags                                                         |
| `albumIds`         | `string[]`        | Associated album IDs                                              |
| `targetId?`        | `string`          | Linked target ID                                                  |
| `sessionId?`       | `string`          | Linked session ID                                                 |
| `thumbnailUri?`    | `string`          | Thumbnail file URI                                                |
| `hash?`            | `string`          | Content hash                                                      |
| `qualityScore?`    | `number`          | Frame quality score                                               |
| `notes?`           | `string`          | User notes                                                        |
| `location?`        | `GeoLocation`     | Observation location                                              |

### ViewerState

Display parameters for the FITS viewer.

| Field           | Type           | Description                 |
| --------------- | -------------- | --------------------------- |
| `stretch`       | `StretchType`  | Active stretch algorithm    |
| `colormap`      | `ColormapType` | Active colormap             |
| `blackPoint`    | `number`       | Histogram black point (0–1) |
| `whitePoint`    | `number`       | Histogram white point (0–1) |
| `gamma`         | `number`       | Gamma correction            |
| `brightness`    | `number`       | Brightness adjustment       |
| `contrast`      | `number`       | Contrast adjustment         |
| `currentHDU`    | `number`       | Active HDU index            |
| `currentFrame`  | `number`       | Active frame index (cubes)  |
| `showGrid`      | `boolean`      | Grid overlay                |
| `showCrosshair` | `boolean`      | Crosshair overlay           |
| `showPixelInfo` | `boolean`      | Pixel inspector overlay     |
| `showMiniMap`   | `boolean`      | Minimap overlay             |
| `annotations`   | `Annotation[]` | User annotations            |

### Album

Image album with optional smart rules.

| Field           | Type               | Description                             |
| --------------- | ------------------ | --------------------------------------- |
| `id`            | `string`           | Unique identifier                       |
| `name`          | `string`           | Album name                              |
| `description?`  | `string`           | Optional description                    |
| `coverImageId?` | `string`           | Cover image reference                   |
| `createdAt`     | `number`           | Unix timestamp                          |
| `updatedAt`     | `number`           | Unix timestamp                          |
| `imageIds`      | `string[]`         | Contained image IDs                     |
| `isSmart`       | `boolean`          | Whether rules are evaluated dynamically |
| `smartRules?`   | `SmartAlbumRule[]` | Dynamic filtering rules                 |
| `sortOrder?`    | `number`           | Display order                           |

### SmartAlbumRule

Rule definition for smart albums.

| Field      | Type                                               | Description                                       |
| ---------- | -------------------------------------------------- | ------------------------------------------------- |
| `field`    | `string`                                           | Metadata field to match                           |
| `operator` | `string`                                           | `equals`, `contains`, `gt`, `lt`, `between`, `in` |
| `value`    | `string \| number \| string[] \| [number, number]` | Comparison value                                  |

### Annotation

User annotation on a FITS image.

| Field     | Type             | Description                               |
| --------- | ---------------- | ----------------------------------------- |
| `id`      | `string`         | Unique identifier                         |
| `type`    | `AnnotationType` | `circle`, `rect`, `text`, `arrow`, `star` |
| `x`, `y`  | `number`         | Position in image coordinates             |
| `color?`  | `string`         | Display color                             |
| `text?`   | `string`         | Text content (for `text` type)            |
| `radius?` | `number`         | Radius (for `circle` type)                |

## Enumeration Types

### StretchType

```typescript
type StretchType =
  | "linear"
  | "sqrt"
  | "log"
  | "asinh"
  | "power"
  | "zscale"
  | "minmax"
  | "percentile";
```

### ColormapType

```typescript
type ColormapType =
  | "grayscale"
  | "inverted"
  | "heat"
  | "cool"
  | "thermal"
  | "rainbow"
  | "jet"
  | "viridis"
  | "plasma"
  | "magma"
  | "inferno"
  | "cividis"
  | "cubehelix"
  | "red"
  | "green"
  | "blue";
```

### BuiltinFrameType

```typescript
type BuiltinFrameType = "light" | "dark" | "flat" | "bias" | "darkflat" | "unknown";
```

### FrameTypeSource

```typescript
type FrameTypeSource = "header" | "filename" | "rule" | "manual" | "fallback";
```

## Source of Truth

- **All types:** `src/lib/fits/types.ts`
- **Viewer store:** `src/stores/viewer/useViewerStore.ts`
- **Album store:** `src/stores/gallery/useAlbumStore.ts`
- **Gallery store:** `src/stores/gallery/useGalleryStore.ts`
