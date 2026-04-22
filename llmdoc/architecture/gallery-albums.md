# Gallery & Albums Architecture

## 1. Identity

- **What it is:** Image organization system with manual albums, smart rule-based albums, thumbnail caching, and batch operations.
- **Purpose:** Provides astronomers with flexible tools to organize, search, and manage large collections of FITS images.

## 2. Core Components

### Album Management

- `src/lib/gallery/albumManager.ts`
  - `createAlbum(name, options)` — Creates manual albums.
  - `createSmartAlbum(name, rules)` — Creates albums with dynamic rule evaluation.
  - `evaluateSmartRules(album, files)` — Evaluates smart rules against current file metadata.
  - `suggestSmartAlbums(files)` — Auto-suggests album rules based on file diversity.

### Metadata Index

- `src/lib/gallery/metadataIndex.ts`
  - `buildMetadataIndex(files)` — Creates a searchable index from FITS metadata.
  - `searchFiles(index, query)` — Full-text search across filenames, objects, and tags.
  - `groupByLocation(files)` / `groupByDate(files)` / `groupByObject(files)` — Metadata grouping utilities.

### Frame Classification

- `src/lib/gallery/frameClassifier.ts`
  - `classifyFrameType(metadata)` — Auto-classifies frames as `light`, `dark`, `flat`, `bias`, `darkflat`, or `unknown` from headers and filenames.
  - Supports custom frame types and user-defined classification rules.

### Thumbnail Cache

- `src/lib/gallery/thumbnailCache.ts` — Thumbnail URI resolution and cache management.
- `src/lib/gallery/thumbnailGenerator.ts` — Thumbnail generation from FITS/video sources.
- `src/lib/gallery/thumbnailWorkflow.ts` — Orchestrates thumbnail lifecycle (generation, pruning, cache policy).

### Duplicate Detection

- `src/lib/gallery/duplicateDetector.ts`
  - `computeQuickHash(file)` — Fast hash for duplicate candidate detection.
  - `findDuplicateGroups(files)` — Groups potential duplicates for review.

### Batch Operations

- `src/lib/gallery/fileRenamer.ts`
  - `generateFilename(template, metadata)` — Template-based batch renaming.
  - `previewRenames(files, template)` — Preview changes before applying.
- `src/lib/gallery/integrationReport.ts`
  - `generateIntegrationReport(files)` — Exposure statistics grouped by target/filter.
  - `exportReportAsMarkdown(report)` — Markdown export for sharing.

### Stores & Hooks

- `src/stores/gallery/useAlbumStore.ts` — Album CRUD with MMKV persistence.
- `src/stores/gallery/useGalleryStore.ts` — Gallery view mode, filters, and selection state.
- `src/hooks/gallery/useAlbums.ts` — Album management hooks.
- `src/hooks/gallery/useGallery.ts` — Returns filtered files, grouped data, and search function.
- `src/hooks/gallery/useThumbnail.ts` — Thumbnail loading with cache awareness.

## 3. Execution Flow

### Gallery Browse Flow

1. **Index build:** `useGallery` calls `buildMetadataIndex` on app load.
2. **Filter application:** Store filters (object, filter, frame type, date) are applied.
3. **Search:** Full-text search narrows results via `searchFiles`.
4. **Rendering:** `ThumbnailGrid` displays a `FlashList` of filtered images.

### Smart Album Flow

1. **Rule definition:** User creates rules (field + operator + value).
2. **Evaluation:** `evaluateSmartRules` matches each file's metadata against rules.
3. **Dynamic updates:** Album contents update automatically as files change.
4. **Refresh:** `refreshSmartAlbums` re-evaluates all smart albums.

### Batch Rename Flow

1. **Template selection:** User selects template variables (`{object}`, `{date}`, `{filter}`, etc.).
2. **Preview:** `previewRenames` shows up to 20 proposed changes.
3. **Confirmation:** User confirms; `fileRenamer` applies changes.

## 4. Design Rationale

- **Smart albums:** Rules are evaluated on-the-fly rather than storing static image lists, ensuring albums stay current.
- **Thumbnail cache:** Separated generation, storage, and resolution to support both FITS and video thumbnails with different backends.
- **Frame classification:** Automatic classification reduces manual sorting; custom rules handle edge cases.
- **Integration reports:** Automated exposure statistics help astronomers track imaging progress per target.

## 5. Source of Truth

- **Album manager:** `src/lib/gallery/albumManager.ts`
- **Metadata index:** `src/lib/gallery/metadataIndex.ts`
- **Frame classifier:** `src/lib/gallery/frameClassifier.ts`
- **Thumbnail cache:** `src/lib/gallery/thumbnailCache.ts`
- **Stores:** `src/stores/gallery/useAlbumStore.ts`, `useGalleryStore.ts`
- **Tests:** `src/lib/gallery/__tests__/`, `src/hooks/gallery/__tests__/`

## See Also

- [How to Manage the Gallery](../how-to/manage-gallery.md) — User guide for gallery operations
- [Core Viewing Architecture](core-viewing-architecture.md) — Gallery layer in the viewing pipeline
- [FITS Data Models](../reference/fits-data-models.md) — Album and SmartAlbumRule types
