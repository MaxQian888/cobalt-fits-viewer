import React from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import FilesScreen from "../index";
import { useFitsStore } from "../../../stores/files/useFitsStore";
import type { FitsMetadata } from "../../../lib/fits/types";
import type { ImportResult } from "../../../hooks/files/useFileManager";

const mockPush = jest.fn();
const mockMoveFilesToGroup = jest.fn();
const mockAssignFilesToGroup = jest.fn();
const mockRemoveFileMappings = jest.fn();
const mockAddImagesToAlbum = jest.fn();
const mockLogAction = jest.fn();
const mockLogSuccess = jest.fn();
const mockLogFailure = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock("../../../hooks/common/useLogger", () => ({
  usePageLogger: () => ({
    logAction: mockLogAction,
    logSuccess: mockLogSuccess,
    logFailure: mockLogFailure,
  }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => ({
    layoutMode: "portrait",
    isLandscape: false,
    isLandscapeTablet: false,
    contentPaddingTop: 0,
    horizontalPadding: 0,
  }),
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      const map: Record<string, string> = {
        "files.title": "File Manager",
        "files.importFailed": "Import Failed",
        "files.importZipUnavailable": "ZIP import unavailable",
        "files.noSupportedInFolder": "No supported files in folder",
        "files.noSupportedInZip": "No supported files in zip",
        "files.clipboardNoSupportedContent": "Clipboard unsupported",
        "files.mediaLibraryPermissionDenied": "Media permission denied",
        "files.cameraPermissionDenied": "Camera permission denied",
        "files.moveToTrash": "Move to Trash",
        "files.moveToTrashConfirm": "Move selected files to trash?",
        "files.undoFailed": "Undo failed",
        "files.restoreSuccess": `Restored ${String(opts?.count ?? "")}`.trim(),
        "files.restoreFailed": "Restore failed",
        "files.emptyTrash": "Empty Trash",
        "files.emptyTrashConfirm": "Delete all trashed files?",
        "files.emptyTrashSuccess": `Deleted ${String(opts?.count ?? "")}`.trim(),
        "files.exportSuccess": `Exported ${String(opts?.count ?? "")}`.trim(),
        "files.exportFailed": "Export failed",
        "files.enterUrl": "Enter URL",
        "files.enterUrlHint": "Paste a remote image URL",
        "files.downloading": "Download",
        "common.cancel": "Cancel",
        "common.success": "Success",
        "common.error": "Error",
        "files.importing": "Importing",
        "files.extracting": "Extracting",
        "files.scanning": "Scanning",
        "files.clipboardImporting": "Importing clipboard",
        "files.mediaLibraryImporting": "Importing media",
        "files.recordingImporting": "Importing recording",
        "files.importResultCopyFailed": "Failed to copy import summary",
        "files.importResultCopySuccess": "Import summary copied to clipboard",
        "files.importPartialMsg": `Imported ${String(opts?.success ?? 0)}/${String(opts?.total ?? 0)}`,
        "files.importSkippedDuplicates": `Skipped duplicates ${String(opts?.count ?? 0)}`,
        "files.importSkippedUnsupported": `Skipped unsupported ${String(opts?.count ?? 0)}`,
        "files.importResultFailedEntries": "Failed entries",
        "files.importResultNoFailures": "No failures",
        "files.importFailureUnknown": "Unknown import error",
        "files.importFailureUnsupportedFormat": "Unsupported file format",
      };
      return map[key] ?? key;
    },
  }),
}));

jest.mock("heroui-native", () => {
  const { Pressable, Text, TextInput, View } = require("react-native");
  const Dialog = ({ isOpen, children }: any) => (isOpen ? <View>{children}</View> : null);
  Dialog.Portal = ({ children }: any) => <View>{children}</View>;
  Dialog.Overlay = () => null;
  Dialog.Content = ({ children }: any) => <View>{children}</View>;
  Dialog.Close = () => null;
  Dialog.Title = ({ children }: any) => <Text>{children}</Text>;
  Dialog.Description = ({ children }: any) => <Text>{children}</Text>;

  const Button = ({ onPress, children, isDisabled, testID }: any) => (
    <Pressable testID={testID} onPress={isDisabled ? undefined : onPress}>
      {children}
    </Pressable>
  );
  Button.Label = ({ children }: any) => <Text>{children}</Text>;

  const Input = ({ value, onChangeText, placeholder }: any) => (
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} />
  );

  const TextField = ({ children }: any) => <View>{children}</View>;

  return {
    Button,
    Dialog,
    Input,
    TextField,
  };
});

const mockFileGroupState = {
  groups: [] as Array<{ id: string; name: string; parentId?: string }>,
  fileGroupMap: {} as Record<string, string[]>,
  getChildGroups: jest.fn(() => []),
  getRootGroups: jest.fn(() => []),
  getGroupStats: jest.fn(() => ({ fileCount: 0, totalSize: 0 })),
  getGroupPath: jest.fn(() => []),
  getFilesInGroup: jest.fn(() => []),
  moveFilesToGroup: mockMoveFilesToGroup,
  moveGroup: jest.fn(),
  createGroup: jest.fn(() => "new-group"),
  updateGroup: jest.fn(),
  removeGroup: jest.fn(),
  assignFilesToGroup: mockAssignFilesToGroup,
  removeFilesFromGroup: jest.fn(),
  removeFileMappings: mockRemoveFileMappings,
  getFileGroupIds: jest.fn(() => []),
  getGroupById: jest.fn(),
};

jest.mock("../../../stores/files/useFileGroupStore", () => {
  const useFileGroupStore = (selector: (state: typeof mockFileGroupState) => unknown) =>
    selector(mockFileGroupState);
  useFileGroupStore.getState = () => mockFileGroupState;
  useFileGroupStore.setState = jest.fn((next: Partial<typeof mockFileGroupState>) => {
    Object.assign(mockFileGroupState, next);
  });
  return { useFileGroupStore };
});

const mockSettingsStore = {
  fileListStyle: "list",
  setFileListStyle: jest.fn((value: string) => {
    mockSettingsStore.fileListStyle = value;
  }),
  fileListGridColumns: 3,
  setFileListGridColumns: jest.fn((value: number) => {
    mockSettingsStore.fileListGridColumns = value;
  }),
  thumbnailShowFilename: true,
  thumbnailShowObject: false,
  thumbnailShowFilter: true,
  thumbnailShowExposure: false,
  confirmDestructiveActions: true,
  frameClassificationConfig: {
    frameTypes: [
      { key: "light", label: "Light", builtin: true },
      { key: "dark", label: "Dark", builtin: true },
      { key: "flat", label: "Flat", builtin: true },
      { key: "bias", label: "Bias", builtin: true },
      { key: "darkflat", label: "Dark Flat", builtin: true },
      { key: "unknown", label: "Unknown", builtin: true },
    ],
    rules: [],
  },
};

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsStore) => unknown) =>
    selector(mockSettingsStore),
}));

const mockTrashStore = {
  items: [] as Array<{ trashId: string }>,
};

jest.mock("../../../stores/files/useTrashStore", () => ({
  useTrashStore: (selector: (state: typeof mockTrashStore) => unknown) => selector(mockTrashStore),
}));

const mockFileManager = {
  isImporting: false,
  importProgress: { phase: "picking", percent: 0, current: 0, total: 0 },
  importError: null as string | null,
  lastImportResult: null as ImportResult | null,
  isZipImportAvailable: true,
  pickAndImportFile: jest.fn(),
  pickAndImportFromMediaLibrary: jest.fn(),
  recordAndImportVideo: jest.fn(),
  pickAndImportFolder: jest.fn(),
  pickAndImportZip: jest.fn(),
  importFromUrl: jest.fn(),
  importFromClipboard: jest.fn(),
  cancelImport: jest.fn(),
  handleDeleteFiles: jest.fn(() => ({ success: 1, failed: 0, token: "undo-1" })),
  undoLastDelete: jest.fn<
    { success: boolean; restored: number; failed: number; error?: string },
    [string]
  >(() => ({ success: true, restored: 1, failed: 0 })),
  restoreFromTrash: jest.fn(() => ({ success: 1, failed: 0 })),
  emptyTrash: jest.fn(() => ({ deleted: 1, failed: 0 })),
  exportFiles: jest.fn(async () => ({
    success: true,
    exported: 2,
    failed: 0,
    shared: true,
  })),
  groupFiles: jest.fn(() => ({ success: 1, failed: 0 })),
  handleRenameFiles: jest.fn(() => ({ success: 1, failed: 0 })),
};

jest.mock("../../../hooks/files/useFileManager", () => ({
  useFileManager: () => mockFileManager,
}));

jest.mock("../../../hooks/gallery/useAlbums", () => ({
  useAlbums: () => ({
    albums: [{ id: "album-1", name: "Favorites" }],
    addImagesToAlbum: mockAddImagesToAlbum,
  }),
}));

jest.mock("../../../components/common/GuideTarget", () => ({
  GuideTarget: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("../../../components/common/LoadingOverlay", () => ({
  LoadingOverlay: (props: { visible: boolean; message: string; onCancel: () => void }) => {
    const { Pressable, Text, View } = require("react-native");
    return props.visible ? (
      <View testID="loading-overlay">
        <Text>{props.message}</Text>
        <Pressable testID="loading-overlay-cancel" onPress={props.onCancel}>
          <Text>Cancel Loading</Text>
        </Pressable>
      </View>
    ) : null;
  },
}));

jest.mock("../../../components/common/QuickLookModal", () => ({
  QuickLookModal: (props: {
    visible: boolean;
    file: FitsMetadata | null;
    onClose: () => void;
    onOpenViewer: (id: string) => void;
    onOpenEditor: (id: string) => void;
    onToggleFavorite: (id: string) => void;
    onDelete: (id: string) => void;
    onRename: (id: string) => void;
    onAddTag: (id: string) => void;
  }) => {
    const { Pressable, Text, View } = require("react-native");
    if (!props.visible || !props.file) return null;
    return (
      <View testID="quick-look-modal">
        <Text>{props.file.filename}</Text>
        <Pressable
          testID="quick-look-open-viewer"
          onPress={() => props.onOpenViewer(props.file!.id)}
        >
          <Text>Open Viewer</Text>
        </Pressable>
        <Pressable
          testID="quick-look-open-editor"
          onPress={() => props.onOpenEditor(props.file!.id)}
        >
          <Text>Open Editor</Text>
        </Pressable>
        <Pressable
          testID="quick-look-favorite"
          onPress={() => props.onToggleFavorite(props.file!.id)}
        >
          <Text>Favorite</Text>
        </Pressable>
        <Pressable testID="quick-look-delete" onPress={() => props.onDelete(props.file!.id)}>
          <Text>Delete</Text>
        </Pressable>
        <Pressable testID="quick-look-rename" onPress={() => props.onRename(props.file!.id)}>
          <Text>Rename</Text>
        </Pressable>
        <Pressable testID="quick-look-tag" onPress={() => props.onAddTag(props.file!.id)}>
          <Text>Tag</Text>
        </Pressable>
        <Pressable testID="quick-look-close" onPress={props.onClose}>
          <Text>Close</Text>
        </Pressable>
      </View>
    );
  },
}));

jest.mock("../../../components/gallery/AlbumPickerSheet", () => ({
  AlbumPickerSheet: (props: {
    visible: boolean;
    onClose: () => void;
    onSelect: (albumId: string) => void;
  }) => {
    const { Pressable, Text, View } = require("react-native");
    return props.visible ? (
      <View testID="album-picker-sheet">
        <Pressable testID="album-picker-select" onPress={() => props.onSelect("album-1")}>
          <Text>Select Album</Text>
        </Pressable>
        <Pressable testID="album-picker-close" onPress={props.onClose}>
          <Text>Close Album</Text>
        </Pressable>
      </View>
    ) : null;
  },
}));

jest.mock("../../../components/gallery/BatchTagSheet", () => ({
  BatchTagSheet: (props: { visible: boolean; onClose: () => void }) => {
    const { Pressable, Text, View } = require("react-native");
    return props.visible ? (
      <View testID="batch-tag-sheet">
        <Pressable testID="batch-tag-close" onPress={props.onClose}>
          <Text>Close Tag</Text>
        </Pressable>
      </View>
    ) : null;
  },
}));

jest.mock("../../../components/gallery/BatchRenameSheet", () => ({
  BatchRenameSheet: (props: {
    visible: boolean;
    onApplyRenames: (ops: Array<{ fileId: string; filename: string }>) => void;
    onClose: () => void;
  }) => {
    const { Pressable, Text, View } = require("react-native");
    return props.visible ? (
      <View testID="batch-rename-sheet">
        <Pressable
          testID="batch-rename-apply"
          onPress={() => props.onApplyRenames([{ fileId: "file-1", filename: "renamed.fits" }])}
        >
          <Text>Apply Rename</Text>
        </Pressable>
        <Pressable testID="batch-rename-close" onPress={props.onClose}>
          <Text>Close Rename</Text>
        </Pressable>
      </View>
    ) : null;
  },
}));

jest.mock("../../../components/gallery/TrashSheet", () => ({
  TrashSheet: (props: {
    visible: boolean;
    onClose: () => void;
    onRestore: (trashIds: string[]) => void;
    onDeleteForever: (trashIds?: string[]) => void;
  }) => {
    const { Pressable, Text, View } = require("react-native");
    return props.visible ? (
      <View testID="trash-sheet">
        <Pressable testID="trash-restore" onPress={() => props.onRestore(["trash-1"])}>
          <Text>Restore Trash</Text>
        </Pressable>
        <Pressable testID="trash-delete-forever" onPress={() => props.onDeleteForever(["trash-1"])}>
          <Text>Delete Forever</Text>
        </Pressable>
        <Pressable testID="trash-close" onPress={props.onClose}>
          <Text>Close Trash</Text>
        </Pressable>
      </View>
    ) : null;
  },
}));

jest.mock("../../../components/gallery/FileGroupSheet", () => ({
  FileGroupSheet: (props: {
    visible: boolean;
    onClose: () => void;
    onApplyGroup: (groupId: string) => void;
  }) => {
    const { Pressable, Text, View } = require("react-native");
    return props.visible ? (
      <View testID="file-group-sheet">
        <Pressable testID="file-group-apply" onPress={() => props.onApplyGroup("group-1")}>
          <Text>Apply Group</Text>
        </Pressable>
        <Pressable testID="file-group-close" onPress={props.onClose}>
          <Text>Close Group</Text>
        </Pressable>
      </View>
    ) : null;
  },
}));

jest.mock("../../../components/files", () => {
  const { Pressable, Text, View } = require("react-native");
  const { useFitsStore } = require("../../../stores/files/useFitsStore");

  return {
    FilesHeader: ({ displayCount, totalCount }: { displayCount: number; totalCount: number }) => (
      <View>
        <Text>File Manager</Text>
        <Text>{`Displaying ${displayCount}/${totalCount}`}</Text>
      </View>
    ),
    FilesToolbar: (props: {
      onImport: () => void;
      onEnterSelection: () => void;
      onTrash: () => void;
      onSelectAllVisible: () => void;
      onMoreActions: () => void;
      onBatchDelete: () => void;
      onClearSelection: () => void;
      onConvert: () => void;
      isSelectionMode: boolean;
    }) => (
      <View>
        <Pressable testID="toolbar-import" onPress={props.onImport}>
          <Text>Open Import</Text>
        </Pressable>
        <Pressable testID="e2e-action-tabs__index-enter-selection" onPress={props.onEnterSelection}>
          <Text>Selection Mode</Text>
        </Pressable>
        <Pressable testID="e2e-action-tabs__index-open-trash" onPress={props.onTrash}>
          <Text>Trash</Text>
        </Pressable>
        <Pressable testID="e2e-action-tabs__index-select-all" onPress={props.onSelectAllVisible}>
          <Text>Select All</Text>
        </Pressable>
        <Pressable testID="toolbar-more-actions" onPress={props.onMoreActions}>
          <Text>Batch Actions</Text>
        </Pressable>
        {props.isSelectionMode && (
          <>
            <Pressable testID="files-batch-delete-button" onPress={props.onBatchDelete}>
              <Text>Delete Selected</Text>
            </Pressable>
            <Pressable testID="toolbar-clear-selection" onPress={props.onClearSelection}>
              <Text>Clear Selection</Text>
            </Pressable>
          </>
        )}
        <Pressable testID="toolbar-convert" onPress={props.onConvert}>
          <Text>Convert</Text>
        </Pressable>
      </View>
    ),
    FilesSelectionBar: (props: {
      selectedCount: number;
      onCompare: () => void;
      onBatchConvert: () => void;
      onStacking: () => void;
    }) => (
      <View>
        <Text>{`${props.selectedCount} selected`}</Text>
        <Pressable testID="e2e-action-tabs__index-open-compare-bar" onPress={props.onCompare}>
          <Text>Compare</Text>
        </Pressable>
        <Pressable testID="selection-bar-batch-convert" onPress={props.onBatchConvert}>
          <Text>Batch Convert</Text>
        </Pressable>
        <Pressable testID="files-go-to-stacking-button" onPress={props.onStacking}>
          <Text>Stack</Text>
        </Pressable>
      </View>
    ),
    FilesSortBar: (props: {
      onSortToggle: (key: "name" | "date" | "size" | "quality") => void;
      onStyleChange: (value: string) => void;
      onGridColumnsChange: (value: number) => void;
    }) => (
      <View>
        <Pressable testID="sort-quality" onPress={() => props.onSortToggle("quality")}>
          <Text>Sort Quality</Text>
        </Pressable>
        <Pressable testID="switch-folder-style" onPress={() => props.onStyleChange("folder")}>
          <Text>Folder Style</Text>
        </Pressable>
        <Pressable testID="grid-cols-2" onPress={() => props.onGridColumnsChange(2)}>
          <Text>Grid 2</Text>
        </Pressable>
      </View>
    ),
    FilesFilterBar: (props: {
      onFavoriteToggle: () => void;
      onObjectChange: (value: string) => void;
      onClearFilters: () => void;
    }) => (
      <View>
        <Pressable testID="filter-favorite" onPress={props.onFavoriteToggle}>
          <Text>Favorite Filter</Text>
        </Pressable>
        <Pressable testID="filter-object-m42" onPress={() => props.onObjectChange("M42")}>
          <Text>Filter M42</Text>
        </Pressable>
        <Pressable testID="clear-filters" onPress={props.onClearFilters}>
          <Text>Clear Filters</Text>
        </Pressable>
      </View>
    ),
    FilesContent: (props: {
      displayFiles: FitsMetadata[];
      ListHeader: React.ReactNode;
      onFilePress: (file: FitsMetadata) => void;
      onFileLongPress: (file: FitsMetadata) => void;
      onSingleDelete: (id: string) => void;
    }) => (
      <View testID="files-content">
        {props.ListHeader}
        {props.displayFiles.map((file) => (
          <View key={file.id}>
            <Text>{file.filename}</Text>
            <Pressable testID={`file-press-${file.id}`} onPress={() => props.onFilePress(file)}>
              <Text>{`Press ${file.filename}`}</Text>
            </Pressable>
            <Pressable
              testID={`file-long-press-${file.id}`}
              onPress={() => props.onFileLongPress(file)}
            >
              <Text>{`Long Press ${file.filename}`}</Text>
            </Pressable>
            <Pressable
              testID={`file-delete-${file.id}`}
              onPress={() => props.onSingleDelete(file.id)}
            >
              <Text>{`Delete ${file.filename}`}</Text>
            </Pressable>
          </View>
        ))}
      </View>
    ),
    ImportOptionsSheet: (props: {
      visible: boolean;
      onImportFile: () => void;
      onImportFolder: () => void;
      onImportZip: () => void;
      onImportUrl: () => void;
      onImportClipboard: () => void;
      onImportMediaLibrary: () => void;
      onRecordVideo: () => void;
      onOpenChange: (open: boolean) => void;
    }) =>
      props.visible ? (
        <View testID="import-options-sheet">
          <Pressable testID="import-file" onPress={props.onImportFile}>
            <Text>Import File</Text>
          </Pressable>
          <Pressable testID="import-folder" onPress={props.onImportFolder}>
            <Text>Import Folder</Text>
          </Pressable>
          <Pressable testID="import-zip" onPress={props.onImportZip}>
            <Text>Import Zip</Text>
          </Pressable>
          <Pressable testID="import-url" onPress={props.onImportUrl}>
            <Text>Import Url</Text>
          </Pressable>
          <Pressable testID="import-clipboard" onPress={props.onImportClipboard}>
            <Text>Import Clipboard</Text>
          </Pressable>
          <Pressable testID="import-media" onPress={props.onImportMediaLibrary}>
            <Text>Import Media</Text>
          </Pressable>
          <Pressable testID="record-video" onPress={props.onRecordVideo}>
            <Text>Record Video</Text>
          </Pressable>
          <Pressable testID="close-import-sheet" onPress={() => props.onOpenChange(false)}>
            <Text>Close Import Sheet</Text>
          </Pressable>
        </View>
      ) : null,
    ImportResultSheet: (props: {
      visible: boolean;
      failedEntries: Array<{ name: string; reason: string }>;
      onCopy: () => void;
    }) =>
      props.visible ? (
        <View testID="import-result-sheet">
          {props.failedEntries.map((entry) => (
            <Text key={entry.name}>{`${entry.name}:${entry.reason}`}</Text>
          ))}
          <Pressable testID="import-result-copy" onPress={props.onCopy}>
            <Text>Copy Result</Text>
          </Pressable>
        </View>
      ) : null,
    FolderZipImportOptionsSheet: (props: {
      visible: boolean;
      kind: "folder" | "zip";
      onConfirm: (options: Record<string, unknown>) => void;
      onOpenChange: (open: boolean) => void;
    }) =>
      props.visible ? (
        <View testID="folder-zip-options-sheet">
          <Text>{props.kind}</Text>
          <Pressable
            testID="confirm-placement"
            onPress={() =>
              props.onConfirm({
                destinationMode: props.kind === "zip" ? "existing" : "root",
                destinationGroupId: props.kind === "zip" ? "group-2" : null,
                preserveStructure: props.kind === "folder",
              })
            }
          >
            <Text>Confirm Placement</Text>
          </Pressable>
          <Pressable testID="cancel-placement" onPress={() => props.onOpenChange(false)}>
            <Text>Cancel Placement</Text>
          </Pressable>
        </View>
      ) : null,
    SelectionActionsSheet: (props: {
      visible: boolean;
      onInvertSelection: () => void;
      onBatchFavorite: () => void;
      onAlbumPicker: () => void;
      onBatchTag: () => void;
      onBatchRename: () => void;
      onGroupSheet: () => void;
      onMoveToFolder: () => void;
      onBatchExport: () => void;
      onBatchConvert: () => void;
      onCompare: () => void;
      onStacking: () => void;
      onOpenChange: (open: boolean) => void;
      onSelectAllVisible: () => void;
    }) =>
      props.visible ? (
        <View testID="selection-actions-sheet">
          <Pressable testID="selection-invert" onPress={props.onInvertSelection}>
            <Text>Invert</Text>
          </Pressable>
          <Pressable testID="selection-favorite" onPress={props.onBatchFavorite}>
            <Text>Favorite</Text>
          </Pressable>
          <Pressable testID="selection-album" onPress={props.onAlbumPicker}>
            <Text>Album</Text>
          </Pressable>
          <Pressable testID="selection-tag" onPress={props.onBatchTag}>
            <Text>Tag</Text>
          </Pressable>
          <Pressable testID="selection-rename" onPress={props.onBatchRename}>
            <Text>Rename</Text>
          </Pressable>
          <Pressable testID="selection-group" onPress={props.onGroupSheet}>
            <Text>Group</Text>
          </Pressable>
          <Pressable testID="selection-move" onPress={props.onMoveToFolder}>
            <Text>Move</Text>
          </Pressable>
          <Pressable testID="selection-export" onPress={props.onBatchExport}>
            <Text>Export</Text>
          </Pressable>
          <Pressable testID="selection-batch-convert" onPress={props.onBatchConvert}>
            <Text>Batch Convert</Text>
          </Pressable>
          <Pressable testID="selection-compare" onPress={props.onCompare}>
            <Text>Compare</Text>
          </Pressable>
          <Pressable testID="selection-stacking" onPress={props.onStacking}>
            <Text>Stacking</Text>
          </Pressable>
          <Pressable testID="selection-select-all" onPress={props.onSelectAllVisible}>
            <Text>Select All Visible</Text>
          </Pressable>
          <Pressable testID="selection-close" onPress={() => props.onOpenChange(false)}>
            <Text>Close Actions</Text>
          </Pressable>
        </View>
      ) : null,
    UndoSnackbar: (props: { visible: boolean; onUndo: () => void }) =>
      props.visible ? (
        <Pressable testID="undo-snackbar" onPress={props.onUndo}>
          <Text>Undo</Text>
        </Pressable>
      ) : null,
    FolderPickerSheet: (props: {
      visible: boolean;
      onClose: () => void;
      onSelect: (groupId: string) => void;
    }) =>
      props.visible ? (
        <View testID="folder-picker-sheet">
          <Pressable testID="folder-picker-select" onPress={() => props.onSelect("group-2")}>
            <Text>Select Folder</Text>
          </Pressable>
          <Pressable testID="folder-picker-close" onPress={props.onClose}>
            <Text>Close Folder Picker</Text>
          </Pressable>
        </View>
      ) : null,
    FolderBrowserView: (props: {
      header?: React.ReactNode;
      onImport: () => void;
      onManageFolders: () => void;
      onFilePress: (file: FitsMetadata) => void;
      onFileLongPress: (file: FitsMetadata) => void;
    }) => {
      const file = useFitsStore.getState().files[0];
      return (
        <View testID="folder-browser-view">
          {props.header}
          <Pressable testID="folder-browser-import" onPress={props.onImport}>
            <Text>Folder Import</Text>
          </Pressable>
          <Pressable testID="folder-browser-manage" onPress={props.onManageFolders}>
            <Text>Manage Folders</Text>
          </Pressable>
          {file ? (
            <>
              <Pressable testID="folder-browser-file-press" onPress={() => props.onFilePress(file)}>
                <Text>Press Folder File</Text>
              </Pressable>
              <Pressable
                testID="folder-browser-file-long-press"
                onPress={() => props.onFileLongPress(file)}
              >
                <Text>Long Press Folder File</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      );
    },
    StorageAnalyticsSheet: (props: { visible: boolean; onClose: () => void }) =>
      props.visible ? (
        <View testID="storage-analytics-sheet">
          <Pressable testID="storage-analytics-close" onPress={props.onClose}>
            <Text>Close Storage</Text>
          </Pressable>
        </View>
      ) : null,
  };
});

describe("FilesScreen orchestration", () => {
  let alertSpy: jest.SpyInstance;

  const makeFile = (overrides: Partial<FitsMetadata> = {}): FitsMetadata => ({
    id: "file-1",
    filename: "M42_Light.fits",
    filepath: "file:///document/fits_files/M42_Light.fits",
    fileSize: 1024,
    importDate: 1700000000000,
    frameType: "light",
    isFavorite: false,
    tags: [],
    albumIds: [],
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockSettingsStore.fileListStyle = "list";
    mockSettingsStore.fileListGridColumns = 3;
    mockSettingsStore.confirmDestructiveActions = true;
    mockTrashStore.items = [];
    mockFileGroupState.groups = [{ id: "group-2", name: "Session Folder" }];
    mockFileGroupState.fileGroupMap = {};
    mockFileManager.isImporting = false;
    mockFileManager.importProgress = { phase: "picking", percent: 0, current: 0, total: 0 };
    mockFileManager.importError = null;
    mockFileManager.lastImportResult = null;
    mockFileManager.isZipImportAvailable = true;
    mockFileManager.handleDeleteFiles.mockReturnValue({ success: 1, failed: 0, token: "undo-1" });
    mockFileManager.undoLastDelete.mockReturnValue({ success: true, restored: 1, failed: 0 });
    mockFileManager.restoreFromTrash.mockReturnValue({ success: 1, failed: 0 });
    mockFileManager.emptyTrash.mockReturnValue({ deleted: 1, failed: 0 });
    mockFileManager.exportFiles.mockResolvedValue({
      success: true,
      exported: 2,
      failed: 0,
      shared: true,
    });
    mockFileManager.groupFiles.mockReturnValue({ success: 1, failed: 0 });
    mockFileManager.handleRenameFiles.mockReturnValue({ success: 1, failed: 0 });

    useFitsStore.setState({
      files: [],
      selectedIds: [],
      isSelectionMode: false,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
    alertSpy.mockRestore();
  });

  it("opens import sheet and imports files directly", () => {
    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("import-file"));

    expect(mockFileManager.pickAndImportFile).toHaveBeenCalled();
  });

  it("opens folder placement and confirms folder import options", () => {
    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("import-folder"));
    fireEvent.press(screen.getByTestId("confirm-placement"));

    expect(mockFileManager.pickAndImportFolder).toHaveBeenCalledWith(
      expect.objectContaining({
        destinationMode: "root",
        preserveStructure: true,
      }),
    );
  });

  it("shows an alert when ZIP import is unavailable", () => {
    mockFileManager.isZipImportAvailable = false;
    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("import-zip"));

    expect(Alert.alert).toHaveBeenCalledWith("Import Failed", "ZIP import unavailable");
    expect(mockFileManager.pickAndImportZip).not.toHaveBeenCalled();
  });

  it("opens the URL dialog and submits a trimmed URL", () => {
    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("import-url"));
    fireEvent.changeText(
      screen.getByPlaceholderText("https://example.com/image.png"),
      "  https://example.com/a.fits  ",
    );
    fireEvent.press(screen.getByText("Download"));

    expect(mockFileManager.importFromUrl).toHaveBeenCalledWith("https://example.com/a.fits");
  });

  it("triggers clipboard, media-library, and recording imports from the import sheet", () => {
    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("import-clipboard"));
    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("import-media"));
    fireEvent.press(screen.getByTestId("toolbar-import"));
    fireEvent.press(screen.getByTestId("record-video"));

    expect(mockFileManager.importFromClipboard).toHaveBeenCalled();
    expect(mockFileManager.pickAndImportFromMediaLibrary).toHaveBeenCalled();
    expect(mockFileManager.recordAndImportVideo).toHaveBeenCalled();
  });

  it.each([
    ["noSupportedInFolder", "No supported files in folder"],
    ["noFitsInZip", "No supported files in zip"],
    ["clipboardNoSupportedContent", "Clipboard unsupported"],
    ["mediaLibraryPermissionDenied", "Media permission denied"],
    ["cameraPermissionDenied", "Camera permission denied"],
    ["custom import error", "custom import error"],
  ])("maps import error %s to the expected alert", (errorKey, message) => {
    mockFileManager.importError = errorKey;
    render(<FilesScreen />);

    expect(Alert.alert).toHaveBeenCalledWith("Import Failed", message);
  });

  it("renders folder mode, opens folder management, and routes folder-file presses", () => {
    mockSettingsStore.fileListStyle = "folder";
    useFitsStore.setState({
      files: [makeFile()],
      selectedIds: [],
      isSelectionMode: false,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    expect(screen.getByTestId("folder-browser-view")).toBeTruthy();
    fireEvent.press(screen.getByTestId("folder-browser-manage"));
    expect(screen.getByTestId("file-group-sheet")).toBeTruthy();

    fireEvent.press(screen.getByTestId("folder-browser-file-press"));
    expect(mockPush).toHaveBeenCalledWith("/viewer/file-1");
  });

  it("keeps the shared files header actions visible in folder mode", () => {
    mockSettingsStore.fileListStyle = "folder";
    useFitsStore.setState({
      files: [makeFile()],
      selectedIds: [],
      isSelectionMode: false,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    expect(screen.getByText("File Manager")).toBeTruthy();
    expect(screen.getByTestId("toolbar-import")).toBeTruthy();
  });

  it("opens quick look on long press and routes viewer/editor actions", () => {
    useFitsStore.setState({
      files: [makeFile()],
      selectedIds: [],
      isSelectionMode: false,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("file-long-press-file-1"));
    fireEvent.press(screen.getByTestId("quick-look-open-viewer"));
    fireEvent.press(screen.getByTestId("quick-look-open-editor"));

    expect(mockPush).toHaveBeenCalledWith("/viewer/file-1");
    expect(mockPush).toHaveBeenCalledWith("/editor/file-1");
  });

  it("uses quick look actions to favorite, delete, rename, and tag files", () => {
    useFitsStore.setState({
      files: [makeFile()],
      selectedIds: [],
      isSelectionMode: false,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("file-long-press-file-1"));
    fireEvent.press(screen.getByTestId("quick-look-favorite"));
    expect(useFitsStore.getState().files[0].isFavorite).toBe(true);

    fireEvent.press(screen.getByTestId("quick-look-delete"));
    expect(mockFileManager.handleDeleteFiles).toHaveBeenCalledWith(["file-1"]);

    fireEvent.press(screen.getByTestId("quick-look-rename"));
    expect(screen.getByTestId("batch-rename-sheet")).toBeTruthy();

    fireEvent.press(screen.getByTestId("quick-look-tag"));
    expect(screen.getByTestId("batch-tag-sheet")).toBeTruthy();
  });

  it("opens selection actions to move files to a folder and add them to an album", () => {
    mockFileGroupState.fileGroupMap = { "file-1": ["group-1", "group-3"] };
    useFitsStore.setState({
      files: [makeFile()],
      selectedIds: ["file-1"],
      isSelectionMode: true,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-more-actions"));
    fireEvent.press(screen.getByTestId("selection-move"));
    fireEvent.press(screen.getByTestId("folder-picker-select"));
    expect(mockRemoveFileMappings).toHaveBeenCalledWith(["file-1"]);
    expect(mockAssignFilesToGroup).toHaveBeenCalledWith(["file-1"], "group-2");
    expect(mockMoveFilesToGroup).not.toHaveBeenCalled();

    act(() => {
      useFitsStore.setState({
        ...useFitsStore.getState(),
        selectedIds: ["file-1"],
        isSelectionMode: true,
      });
    });

    fireEvent.press(screen.getByTestId("toolbar-more-actions"));
    fireEvent.press(screen.getByTestId("selection-album"));
    fireEvent.press(screen.getByTestId("album-picker-select"));
    expect(mockAddImagesToAlbum).toHaveBeenCalledWith("album-1", ["file-1"]);
  });

  it("exports selected files and shows success feedback", async () => {
    useFitsStore.setState({
      files: [makeFile({ id: "file-1" }), makeFile({ id: "file-2" })],
      selectedIds: ["file-1", "file-2"],
      isSelectionMode: true,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("toolbar-more-actions"));
    await act(async () => {
      fireEvent.press(screen.getByTestId("selection-export"));
    });

    expect(mockFileManager.exportFiles).toHaveBeenCalledWith(["file-1", "file-2"]);
    expect(Alert.alert).toHaveBeenCalledWith("Success", "Exported 2");
  });

  it("shows an error when undoing a delete fails", () => {
    mockFileManager.handleDeleteFiles.mockReturnValueOnce({
      success: 1,
      failed: 0,
      token: "undo-2",
    });
    mockFileManager.undoLastDelete.mockReturnValueOnce({
      success: false,
      restored: 0,
      failed: 1,
      error: "undoFailed",
    });
    alertSpy.mockImplementation((_title, _message, buttons) => {
      const destructiveBtn = (
        buttons as Array<{ onPress?: () => void; style?: "default" | "cancel" | "destructive" }>
      )?.find((btn) => btn.style === "destructive");
      destructiveBtn?.onPress?.();
    });

    useFitsStore.setState({
      files: [makeFile()],
      selectedIds: ["file-1"],
      isSelectionMode: true,
      sortBy: "date",
      sortOrder: "desc",
      searchQuery: "",
      filterTags: [],
    });

    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("files-batch-delete-button"));
    fireEvent.press(screen.getByTestId("undo-snackbar"));

    expect(Alert.alert).toHaveBeenCalledWith("Error", "Undo failed");
  });

  it("shows partial restore and partial empty-trash errors", () => {
    mockTrashStore.items = [{ trashId: "trash-1" }];
    mockFileManager.restoreFromTrash.mockReturnValueOnce({ success: 1, failed: 1 });
    mockFileManager.emptyTrash.mockReturnValueOnce({ deleted: 1, failed: 1 });
    alertSpy.mockImplementation((_title, _message, buttons) => {
      const destructiveBtn = (
        buttons as Array<{ onPress?: () => void; style?: "default" | "cancel" | "destructive" }>
      )?.find((btn) => btn.style === "destructive");
      destructiveBtn?.onPress?.();
    });

    render(<FilesScreen />);

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-open-trash"));
    fireEvent.press(screen.getByTestId("trash-restore"));
    expect(Alert.alert).toHaveBeenCalledWith("Error", "Restored 1\nRestore failed");

    fireEvent.press(screen.getByTestId("trash-delete-forever"));
    expect(Alert.alert).toHaveBeenCalledWith("Error", "Deleted 1\nRestore failed");
  });
});
