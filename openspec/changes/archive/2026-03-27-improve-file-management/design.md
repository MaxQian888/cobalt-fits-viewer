## Context

The Files tab already supports importing from many sources (document picker, folder, ZIP, URL, clipboard, media library, video recording), plus post-import organization via File Groups (“Folders”), batch actions, and a Trash flow. However:

- Folder and ZIP imports currently flatten the source directory structure (only `name` is preserved), so users lose context that is often the primary organization signal (session folder, target folder, subfolder by frame type, etc.).
- Imported files land in the root “Ungrouped” view unless the user manually moves them into folders afterwards, which becomes tedious for large imports.
- When multiple subfolders contain the same filename, flattening increases the likelihood of name collisions, leading to auto-renames that are hard to trace back to origin.

This change improves file management by making import-time organization first-class, leveraging the existing File Group system without changing the underlying on-disk storage layout.

## Goals / Non-Goals

**Goals:**

- Allow users to select an import destination folder (File Group) so new imports are organized automatically.
- For folder and ZIP imports, optionally preserve source folder structure by creating nested File Groups and assigning imported files to the matching groups.
- Keep behavior backwards compatible: if users do nothing, imports still work and the library remains usable.
- Keep the import pipeline testable and deterministic (group assignment happens only for successfully imported items).

**Non-Goals:**

- Migrating or reorganizing physical on-disk storage (files remain stored under the existing app document directory layout).
- Building a general-purpose auto-organization rules engine beyond import-time mapping.
- Cross-device sync or changes to the backup format/provider behavior as part of this change.

## Decisions

1. **Model directory context explicitly during batch imports**

Folder/ZIP scans will produce entries that include a best-effort `relativeDir` (directory path relative to the chosen root). This is used for grouping only; it does not change the imported filename unless a collision occurs.

Alternatives considered:

- Infer groups from metadata (OBJECT/FILTER/FRAME) only: already partially supported elsewhere, but does not match most users’ folder-based capture workflows.
- Persist original path inside `FitsMetadata`: useful for provenance, but not required for initial grouping; can be added later if needed.

2. **Implement grouping as a pure mapping onto existing File Groups**

Import destination and structure preservation will only affect File Group membership (via `useFileGroupStore.fileGroupMap`). Files remain stored in the existing flat app directory; this keeps the change low-risk and avoids a migration/rollback problem.

Alternatives considered:

- Physically import into subdirectories: improves collision avoidance and some filesystem behaviors, but requires migration, repair tooling, and backup/provider updates.

3. **Create a deterministic “folder tree to file groups” algorithm**

When “preserve structure” is enabled, the importer will:

- Create (or reuse within this import) a root destination group (either user-selected, or newly created with a derived/default name).
- For each unique `relativeDir`, create nested groups for each path segment under the chosen root.
- Assign each successfully imported file to the group that corresponds to its `relativeDir` (or the root group if `relativeDir` is empty/unknown).

To prevent runaway group creation, the implementation will use a depth limit and a maximum group creation cap (exact thresholds to be finalized; see Open Questions). If limits are exceeded, deeper paths are flattened into the closest representable parent.

4. **Wire group assignment into the import pipeline using stable file IDs**

Group assignment requires the imported file ID. The import pipeline will be adjusted so that the file ID is known to the batch layer (either by pre-generating IDs per entry, or by returning the generated ID from `processAndImportFile`). Assignment occurs only after a successful import result.

Alternatives considered:

- Lookup the imported record by filepath/hash after import: fragile (collisions, duplicates, partial failure), and makes testing harder.

5. **UX: add an explicit destination/options step for folder and ZIP imports**

Folder and ZIP imports will present a lightweight options UI before import begins:

- Destination: root (ungrouped), existing folder, or new folder (default name derived from selected folder/ZIP).
- Toggle: preserve folder structure (default ON for folder/ZIP; OFF for single-file imports).

The last-used destination and toggle state are persisted to reduce repeated decisions.

## Risks / Trade-offs

- [Extra step in import flow] → Mitigation: only prompt for folder/ZIP imports, persist last-used options, and keep a sensible default.
- [Large directory trees create many groups] → Mitigation: depth and count caps with flattening behavior; warn in import result if flattening occurred.
- [Platform-specific URI/path differences] → Mitigation: compute `relativeDir` best-effort; on failure, fall back to assigning to the root destination group.
- [Default destination becomes invalid (group deleted)] → Mitigation: validate stored group IDs and fall back to root when missing.

## Migration Plan

No data migration is required. New settings are optional and default to existing behavior (imports to root/ungrouped).

Rollback is safe: the app can ignore the new settings, and created File Groups remain user-visible organization structures without affecting file readability.

## Open Questions

- What are the final caps for folder-structure preservation (max depth, max groups created per import) to balance usability and performance?
- Should “preserve structure” be ON by default for ZIP imports as well as folder imports (likely yes), and should it remember per-import-method or globally?
- Do we want to record import provenance (original relative path) in `FitsMetadata` for traceability, or keep it purely in grouping?

