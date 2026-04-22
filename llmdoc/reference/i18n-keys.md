# i18n Keys Reference

This document catalogs the translation key namespaces and naming conventions used throughout Cobalt FITS Viewer.

## Key Structure

Translation keys use dot notation with lowercase camelCase segments:

```
{namespace}.{section}.{key}
```

Example: `viewer.stretch.blackPoint`

## Namespaces

### `common.*`

Shared action and status strings.

| Key               | English    | Chinese   |
| ----------------- | ---------- | --------- |
| `common.goHome`   | Go Home    | 返回首页  |
| `common.cancel`   | Cancel     | 取消      |
| `common.confirm`  | Confirm    | 确认      |
| `common.delete`   | Delete     | 删除      |
| `common.save`     | Save       | 保存      |
| `common.edit`     | Edit       | 编辑      |
| `common.search`   | Search     | 搜索      |
| `common.loading`  | Loading... | 加载中... |
| `common.error`    | Error      | 错误      |
| `common.success`  | Success    | 成功      |
| `common.selected` | selected   | 已选择    |
| `common.export`   | Export     | 导出      |
| `common.import`   | Import     | 导入      |

### `tabs.*`

Bottom tab navigation labels.

| Key             | English  | Chinese |
| --------------- | -------- | ------- |
| `tabs.files`    | Files    | 文件    |
| `tabs.gallery`  | Gallery  | 图库    |
| `tabs.targets`  | Targets  | 目标    |
| `tabs.sessions` | Observe  | 观测    |
| `tabs.settings` | Settings | 设置    |

### `files.*`

File manager strings.

| Key                   | English            |
| --------------------- | ------------------ |
| `files.title`         | File Manager       |
| `files.importFile`    | Import Image Files |
| `files.importUrl`     | Download from URL  |
| `files.emptyState`    | No files yet       |
| `files.sortByName`    | Name               |
| `files.sortByDate`    | Date               |
| `files.sortBySize`    | Size               |
| `files.deleteConfirm` | Delete this file?  |
| `files.batchDelete`   | Delete Selected    |
| `files.moveToTrash`   | Move to Trash      |
| `files.viewHeader`    | View Header        |

### `gallery.*`

Gallery and album strings.

| Key                         | English            |
| --------------------------- | ------------------ |
| `gallery.title`             | Gallery            |
| `gallery.gridView`          | Grid               |
| `gallery.listView`          | List               |
| `gallery.timelineView`      | Timeline           |
| `gallery.createAlbum`       | Create Album       |
| `gallery.smartAlbum`        | Smart Album        |
| `gallery.addToAlbum`        | Add to Album       |
| `gallery.integrationReport` | Integration Report |

### `viewer.*`

FITS viewer strings.

| Key                  | English      |
| -------------------- | ------------ |
| `viewer.stretch`     | Stretch      |
| `viewer.colormap`    | Colormap     |
| `viewer.histogram`   | Histogram    |
| `viewer.blackPoint`  | Black Point  |
| `viewer.whitePoint`  | White Point  |
| `viewer.gamma`       | Gamma        |
| `viewer.brightness`  | Brightness   |
| `viewer.contrast`    | Contrast     |
| `viewer.overlays`    | Overlays     |
| `viewer.grid`        | Grid         |
| `viewer.crosshair`   | Crosshair    |
| `viewer.pixelInfo`   | Pixel Info   |
| `viewer.miniMap`     | Minimap      |
| `viewer.hduSelector` | HDU Selector |

### `targets.*`

Observation target strings.

| Key                        | English           |
| -------------------------- | ----------------- |
| `targets.title`            | Targets           |
| `targets.addTarget`        | Add Target        |
| `targets.exposureProgress` | Exposure Progress |
| `targets.plannedFilters`   | Planned Filters   |
| `targets.type.galaxy`      | Galaxy            |
| `targets.type.nebula`      | Nebula            |
| `targets.type.cluster`     | Cluster           |
| `targets.type.planet`      | Planet            |
| `targets.status.planned`   | Planned           |
| `targets.status.acquiring` | Acquiring         |
| `targets.status.completed` | Completed         |

### `sessions.*`

Observation session strings.

| Key                         | English            |
| --------------------------- | ------------------ |
| `sessions.title`            | Sessions           |
| `sessions.startLiveSession` | Start Live Session |
| `sessions.endSession`       | End Session        |
| `sessions.equipment`        | Equipment          |
| `sessions.weather`          | Weather            |
| `sessions.seeing`           | Seeing             |

### `converter.*`

Format converter strings.

| Key                        | English         |
| -------------------------- | --------------- |
| `converter.title`          | Convert         |
| `converter.format`         | Format          |
| `converter.quality`        | Quality         |
| `converter.scientificMode` | Scientific Mode |
| `converter.renderedMode`   | Rendered Mode   |
| `converter.batchConvert`   | Batch Convert   |

### `settings.*`

Settings strings.

| Key                    | English     |
| ---------------------- | ----------- |
| `settings.title`       | Settings    |
| `settings.appearance`  | Appearance  |
| `settings.viewer`      | Viewer      |
| `settings.gallery`     | Gallery     |
| `settings.processing`  | Processing  |
| `settings.observation` | Observation |
| `settings.storage`     | Storage     |
| `settings.language`    | Language    |
| `settings.darkMode`    | Dark Mode   |

### `astrometry.*`

Plate solving strings.

| Key                      | English             |
| ------------------------ | ------------------- |
| `astrometry.title`       | Plate Solving       |
| `astrometry.submit`      | Submit              |
| `astrometry.solve`       | Solve               |
| `astrometry.calibration` | Calibration         |
| `astrometry.writeWCS`    | Write WCS to Header |

### `backup.*`

Cloud backup strings.

| Key                            | English      |
| ------------------------------ | ------------ |
| `backup.title`                 | Backup       |
| `backup.backupNow`             | Backup Now   |
| `backup.restore`               | Restore      |
| `backup.providers.googleDrive` | Google Drive |
| `backup.providers.oneDrive`    | OneDrive     |
| `backup.providers.dropbox`     | Dropbox      |
| `backup.providers.webdav`      | WebDAV       |

## Naming Conventions

1. **Namespaces** match feature domains (`viewer`, `gallery`, `targets`, etc.).
2. **Sections** group related keys within a namespace (`viewer.stretch.*`, `viewer.colormap.*`).
3. **Keys** are lowercase camelCase without abbreviations (`blackPoint`, not `bp`).
4. **Actions** use imperative mood (`delete`, `save`, not `deleted` or `saves`).
5. **Booleans/toggles** use adjectives or state nouns (`darkMode`, `showGrid`).

## Source of Truth

- **English:** `src/i18n/locales/en.ts`
- **Chinese:** `src/i18n/locales/zh.ts`
- **Hook:** `src/i18n/useI18n.ts`
- **Config:** `src/i18n/index.ts`
