## Why

The app already has strong file operations (import, trash, grouping, export), but importing from folders/ZIPs loses directory context and drops files into the root view, forcing users to manually reorganize and making large libraries harder to manage. Improving import-time organization will reduce friction, keep “Folders” (File Groups) useful at scale, and make the Files screen easier to navigate after batch imports.

## What Changes

- Add an import-time destination concept: imported items can be assigned to a chosen “Folder” (File Group) automatically.
- For folder and ZIP imports, optionally preserve the source folder structure by creating nested File Groups and assigning imported files into the matching groups.
- Improve import UX by surfacing where imported files were placed (root vs. specific folder tree) and keeping defaults sticky for the next import.

## Capabilities

### New Capabilities

- `folder-aware-import`: Import destinations and optional folder-structure preservation that maps source directories into File Groups (“Folders”) and assigns imported files accordingly.

### Modified Capabilities

<!-- None. -->

## Impact

- UI: Files import flow (`ImportOptionsSheet`) and related import sheets; Files tab folder browser experience.
- Hooks: `useFileManager` import pipeline (folder/ZIP scanning, grouping assignment, import result reporting).
- Stores: `useFileGroupStore` for programmatic group creation and mapping; `useSettingsStore` for import defaults.
- i18n: New strings for import destination, folder structure options, and summary messaging.
- Tests: Update/add Jest tests for folder/ZIP import grouping and destination persistence.

