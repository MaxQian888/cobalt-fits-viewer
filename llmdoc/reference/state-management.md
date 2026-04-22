# State Management Reference

This document provides a high-level summary of the state management system and pointers to source-of-truth information.

## 1. Core Summary

The application uses 18 Zustand stores, all persisted with MMKV via Zustand persist middleware. Stores are organized by domain (FITS files, file groups, gallery, albums, viewer, converter, targets, target groups, sessions, astrometry, backup, video tasks, onboarding, settings, favorite sites, saved themes, logs).

## 2. Source of Truth

- **Storage Adapter:** `src/lib/storage.ts` - Defines `zustandMMKVStorage` using AsyncStorage.
- **All Stores:** `src/stores/` - Directory containing all 18 store files.
- **Store Patterns:** `src/stores/useFitsStore.ts` - Example persisted store with partialize.
- **In-Memory Example:** `src/stores/useViewerStore.ts` - Example in-memory store.
- **Routing Integration:** `src/app/_layout.tsx` - Root layout initializing stores.
- **Backup Integration:** `src/lib/backup/dataSourceFactory.ts` - Serialization for backup/restore.
- **Related Architecture:** `/llmdoc/architecture/infrastructure-architecture.md` - Detailed execution flows.
- **i18n Reference:** `/llmdoc/reference/i18n-keys.md` - Translation key reference.

## See Also

- [Infrastructure Architecture](../architecture/infrastructure-architecture.md) — Store initialization and routing flows
- [How to Add a New Screen](../how-to/add-new-screen.md) — Consuming stores in new routes

## 3. Store Quick Reference

| Store             | Persistence | Key State                      |
| ----------------- | ----------- | ------------------------------ |
| useFitsStore      | MMKV        | files, selectedIds             |
| useViewerStore    | Memory      | stretch, colormap, annotations |
| useSettingsStore  | MMKV        | 140+ settings                  |
| useGalleryStore   | Memory      | viewMode, selection            |
| useTargetStore    | MMKV        | targets, aliases               |
| useSessionStore   | MMKV        | sessions, logEntries           |
| useAlbumStore     | MMKV        | albums, smartRules             |
| useBackupStore    | MMKV        | connections, progress          |
| useConverterStore | Memory      | presets, batchTasks            |
| useLogStore       | Memory      | logEntries                     |
