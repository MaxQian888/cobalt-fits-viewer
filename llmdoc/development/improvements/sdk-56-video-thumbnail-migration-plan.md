# SDK 56 Video Thumbnail Migration Plan

**Date:** 2026-04-12  
**Status:** Prep-only complete; full migration deferred until Expo SDK 56 stable guidance is available.

## Context

The repository currently targets **Expo SDK 55**, and `pnpm exec expo install --check` reports all dependencies as up to date. Expo's SDK 55 documentation marks `expo-video-thumbnails` as deprecated and states that it will be removed in SDK 56 in favor of `generateThumbnailsAsync` from `expo-video`.

Direct video thumbnail usage previously existed in three production paths:

- `src/hooks/video/useVideoProcessing.ts`
- `src/app/video/[id].tsx`
- `src/lib/gallery/thumbnailCache.ts`

This prep wave isolates those call sites behind `src/lib/video/thumbnails.ts` so the repository no longer depends on scattered `expo-video-thumbnails` imports.

## Verified Current-State Facts

- Expo SDK 55 changelog: `expo-video-thumbnails` is deprecated and scheduled for removal in SDK 56.
- `expo-video.generateThumbnailsAsync(...)` returns `VideoThumbnail[]` native image references intended to work with `expo-image`.
- The current thumbnail pipeline persists **file URIs** in `FitsMetadata.thumbnailUri` and expects cache-copy semantics across gallery, file list, trash, album cover, quick look, and settings workflows.
- Because the new API returns native image refs rather than persistent file URIs, the repository cannot safely switch implementations without redesigning the thumbnail storage contract or adding a conversion/export bridge.

## Why the Migration Is Not Finished Yet

The current adapter still delegates to `expo-video-thumbnails` internally. This is intentional.

`generateThumbnailsAsync` is a good rendering primitive, but the repository still needs one of the following before it can become the default backend:

1. A production-validated bridge that converts a `VideoThumbnail` / `SharedRef<'image'>` into a persisted local file URI, or
2. A broader architecture change where UI layers can consume native image refs directly and no longer require `thumbnailUri: string` persistence.

The first path is now technically validated: `expo-image-manipulator` accepts `SharedRef<'image'>` sources and can save them back to the file system via `saveAsync()`. However, the old backend remains the production default until the team explicitly decides to switch the thumbnail source of truth and validates the bridge across real video workflows.

## Prep-Only Work Completed

### 1. Adapter seam introduced

A new local adapter exists at:

- `src/lib/video/thumbnails.ts`

**Current contract:**

- **Input:** `sourceUri`, `timeMs`, optional `quality`, optional `headers`
- **Output:**
  - Current file-backed result: `{ kind: "file", uri, width, height, backend }`
  - Future native-ref result: `{ kind: "native-ref", image, width, height, requestedTimeSec, actualTimeSec, backend }`

The adapter currently uses `expo-video-thumbnails` as the backend and annotates the backend name for future observability. It also exposes a helper that extracts a persistable URI only when the backend is file-backed, so current call sites no longer assume every backend can provide `thumbnailUri` directly.

### 2. Direct production call sites replaced

The following files now call the adapter instead of importing `expo-video-thumbnails` directly:

- `src/hooks/video/useVideoProcessing.ts`
- `src/app/video/[id].tsx`
- `src/lib/gallery/thumbnailCache.ts`

### 3. Regression coverage added

Adapter-specific regression test:

- `src/lib/video/__tests__/thumbnails.test.ts`

Relevant targeted coverage also continues to validate behavior through existing tests:

- `src/hooks/video/__tests__/useVideoProcessing.test.ts`
- `src/lib/gallery/__tests__/thumbnailCache.test.ts`
- `src/lib/gallery/__tests__/thumbnailWorkflow.test.ts`
- `src/hooks/files/__tests__/useFileManager.test.ts`
- `src/app/video/__tests__/resumePlayback.test.tsx`

## Full SDK 56 Migration Checklist

Run these steps only when Expo SDK 56 stable release notes and upgrade guidance are available.

### Phase A — Upgrade truth first

1. Read the Expo SDK 56 stable changelog.
2. Read the official SDK 56 upgrade walkthrough.
3. Run `pnpm exec expo install --check` before changes and capture the mismatch list.
4. Upgrade Expo SDK one version at a time, following the official docs.

### Phase B — Thumbnail backend decision

Choose one path:

#### Path 1 — Preserve persisted file URI model

Implement a bridge that can:

- Call `createVideoPlayer(...)`.
- Call `player.generateThumbnailsAsync(...)`.
- Convert the returned native image ref into a real persisted file URI.
- Continue feeding `thumbnailUri` into existing stores and UI.

This path minimizes app-wide surface change. The adapter already exposes the primitives needed:

- Backend selection for `expo-video`.
- A native-ref result shape.
- `persistGeneratedVideoThumbnailAsync(...)`, which uses `expo-image-manipulator` to write a cache file.

What remains is choosing when production code should switch from the deprecated backend to this bridge-backed path.

#### Path 2 — Migrate to native image refs in memory

Redesign thumbnail consumers so they can work with:

- Persisted file URIs when available.
- Native image refs for freshly generated thumbnails.
- Optional lazy conversion to disk only when needed.

This path reduces dependency on file-copy semantics but requires broader UI and store changes.

### Phase C — Storage contract review

Before switching the backend, review these contracts:

- `FitsMetadata.thumbnailUri`
- `resolveThumbnailUri(...)`
- `copyThumbnailToCache(...)`
- `saveThumbnailFromExternalUri(...)`
- Gallery / album / trash / quick look consumers that assume string URIs

**Questions to answer:**

- Should `thumbnailUri` remain the source of truth?
- Should a second field be introduced for runtime-only native image refs?
- Should cache generation remain file-based for web/native parity?

### Phase D — Platform validation

When SDK 56 is stable, explicitly validate:

- Android New Architecture thumbnail generation path.
- iOS thumbnail generation path after the minimum iOS version bump to 16.4.
- Web fallback behavior (the current adapter intentionally throws on web).
- Cache pruning and thumbnail overwrite behavior.
- Imported video files, derived video outputs, and manual thumbnail updates from the video detail screen.

### Phase E — Verification commands

At minimum, run:

- `pnpm exec expo install --check`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm format:check`
- `pnpm exec jest src/lib/video/__tests__/thumbnails.test.ts --runInBand`
- `pnpm exec jest src/hooks/video/__tests__/useVideoProcessing.test.ts --runInBand`
- `pnpm exec jest src/lib/gallery/__tests__/thumbnailCache.test.ts --runInBand`
- `pnpm test`
- `pnpm audit --prod`
- `pnpm build`

## Known Migration-Sensitive Files

### Thumbnail path and persistence

- `src/lib/video/thumbnails.ts`
- `src/lib/gallery/thumbnailCache.ts`
- `src/lib/gallery/thumbnailWorkflow.ts`
- `src/lib/gallery/thumbnailGenerator.ts`

### Video workflow consumers

- `src/hooks/video/useVideoProcessing.ts`
- `src/app/video/[id].tsx`
- `src/components/video/VideoProcessingSheet.tsx`
- `src/lib/video/metadata.ts`

### UI consumers of persisted thumbnail URIs

- Gallery list/grid components
- Quick look modal
- Recent files section
- Album cover resolution
- Trash sheet
- Astrometry file picker and job cards

## Current Recommendation

Do **not** switch the adapter backend until Expo SDK 56 stable documentation exists **and** the repository team decides whether thumbnails should remain persisted file URIs or evolve toward native image references.

For now, the safest and most valuable preparation work is complete:

- Direct deprecated API usage is isolated.
- Targeted tests exist.
- The migration seam is explicit.
