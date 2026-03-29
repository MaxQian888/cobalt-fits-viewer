## 1. Settings & State

- [x] 1.1 Add persisted settings for import destination and preserve-structure defaults in `useSettingsStore`
- [x] 1.2 Implement validation/fallback for stored default destination group ID (missing group falls back to root)

## 2. Import Entry Modeling

- [x] 2.1 Add a helper to compute `relativeDir` for folder and ZIP scan results (best-effort across platforms)
- [x] 2.2 Thread `relativeDir` through the folder/ZIP import path so batch import knows each entry’s source directory

## 3. Group Tree Creation

- [x] 3.1 Implement a deterministic “relativeDir to File Group” mapper that creates nested groups under a chosen root
- [x] 3.2 Add depth and group-count caps with flattening behavior for oversized folder trees

## 4. Import Pipeline Integration

- [x] 4.1 Adjust the import pipeline so the batch layer can observe the imported `fileId` for each successful entry
- [x] 4.2 Assign successfully imported files to the resolved destination group (and nested group when preserve-structure is enabled)
- [x] 4.3 Ensure skipped/failed entries do not create File Group assignments

## 5. UI Flow

- [x] 5.1 Add a folder/ZIP import options UI (destination: root/existing/new; toggle: preserve structure)
- [x] 5.2 Integrate the new UI flow into the Files tab import actions without adding prompts to non-folder imports by default
- [x] 5.3 Add/update i18n strings for destination selection, preserve-structure toggle, and any new messaging

## 6. Tests & Verification

- [x] 6.1 Add/update unit tests covering import destination assignment, preserve-structure group creation, and flattening caps
- [x] 6.2 Add/update UI tests for the folder/ZIP import options flow (where coverage exists today)
- [ ] 6.3 Run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test`
