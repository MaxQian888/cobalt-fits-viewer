import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import GalleryScreen from "../gallery";
import type {
  Album,
  AlbumStatistics,
  DuplicateImageInfo,
  FileGroup,
  FitsMetadata,
} from "../../../lib/fits/types";
import type { MetadataIndexResult } from "../../../lib/gallery/metadataIndex";

const mockPush = jest.fn();
const mockToastShow = jest.fn();
const mockLogAction = jest.fn();
const mockLogSuccess = jest.fn();
const mockLogFailure = jest.fn();
const mockHapticImpact = jest.fn();
const mockHapticNotify = jest.fn();

type SelectionModeFixture = {
  isSelectionMode: boolean;
  selectedIds: string[];
  toggleSelection: jest.Mock;
  enterSelectionMode: jest.Mock;
  exitSelectionMode: jest.Mock;
  selectAll: jest.Mock;
  reconcileSelection: jest.Mock;
};

type GalleryFixture = {
  files: FitsMetadata[];
  totalCount: number;
  viewMode: "grid" | "list" | "timeline" | "folder";
  gridColumns: number;
  metadataIndex: MetadataIndexResult;
  groupedByDate: Record<string, FitsMetadata[]>;
  search: jest.Mock<FitsMetadata[], [string]>;
};

type AlbumsFixture = {
  albums: Album[];
  filteredAlbums: Album[];
  createAlbum: jest.Mock;
  createSmartAlbum: jest.Mock;
  removeAlbum: jest.Mock;
  updateAlbum: jest.Mock;
  addImagesToAlbum: jest.Mock;
  getSuggestions: jest.Mock;
  albumSearchQuery: string;
  albumSortBy: string;
  albumSortOrder: "asc" | "desc";
  setAlbumSearchQuery: jest.Mock;
  setAlbumSortBy: jest.Mock;
  setAlbumSortOrder: jest.Mock;
  toggleAlbumPin: jest.Mock;
  mergeAlbums: jest.Mock<boolean, [string, string]>;
  updateAlbumNotes: jest.Mock;
  getAlbumStatistics: jest.Mock<AlbumStatistics | null, [string]>;
  duplicateImages: DuplicateImageInfo[];
};

type FileManagerFixture = {
  handleDeleteFiles: jest.Mock<{ success: number; failed: number }, [string[]]>;
  handleRenameFiles: jest.Mock<
    { success: number; failed: number },
    [Array<{ fileId: string; filename: string }>]
  >;
};

const defaultMetadataIndex: MetadataIndexResult = {
  objects: [],
  filters: [],
  frameTypes: [],
  sourceFormats: [],
  instruments: [],
  telescopes: [],
  tags: [],
  locations: [],
  dateRange: null,
  exptimeRange: null,
};

let mockSelectionModeState: SelectionModeFixture;
let mockGalleryState: GalleryFixture;
let mockAlbumsState: AlbumsFixture;
let mockFileManagerState: FileManagerFixture;
let mockGalleryStoreState: {
  setViewMode: jest.Mock;
  setFilterObject: jest.Mock;
  filterObject: string;
  setFilterFrameType: jest.Mock;
  filterFrameType: string;
  setFilterTargetId: jest.Mock;
  filterTargetId: string;
  setFilterFavoriteOnly: jest.Mock;
  filterFavoriteOnly: boolean;
  clearFilters: jest.Mock;
};
let mockSettingsStoreState: {
  thumbnailShowFilename: boolean;
  thumbnailShowObject: boolean;
  thumbnailShowFilter: boolean;
  thumbnailShowExposure: boolean;
  frameClassificationConfig: {
    frameTypes: Array<{ key: string; label: string; builtin?: boolean }>;
    rules: Array<unknown>;
  };
};
let mockResponsiveLayoutState: {
  isLandscape: boolean;
  isLandscapeTablet: boolean;
  contentPaddingTop: number;
  horizontalPadding: number;
};
let mockFileGroupStoreState: {
  groups: FileGroup[];
  fileGroupMap: Record<string, string[]>;
};
let mockLastAlbumActionSheetProps: Record<string, unknown> | null;
let mockLastAlbumMergeSheetProps: Record<string, unknown> | null;
let mockLastDuplicateImagesSheetProps: Record<string, unknown> | null;
let mockLastRenamePromptProps: Record<string, unknown> | null;
let mockLastEditNotesPromptProps: Record<string, unknown> | null;

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock("expo-haptics", () => ({
  NotificationFeedbackType: {
    Warning: "warning",
  },
}));

jest.mock("heroui-native", () => {
  const React = require("react");
  const { Pressable, Text, View } = require("react-native");
  const TabsContext = React.createContext({
    value: "images",
    onValueChange: (_value: string) => undefined,
  });

  function Tabs({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (value: string) => void;
    children: React.ReactNode;
  }) {
    return React.createElement(
      TabsContext.Provider,
      { value: { value, onValueChange } },
      React.createElement(View, { testID: "mock-tabs" }, children),
    );
  }

  Tabs.List = function TabsList({ children }: { children: React.ReactNode }) {
    return React.createElement(View, { testID: "mock-tabs-list" }, children);
  };

  Tabs.Indicator = function TabsIndicator() {
    return React.createElement(View, { testID: "mock-tabs-indicator" });
  };

  Tabs.Trigger = function TabsTrigger({
    value,
    testID,
    children,
  }: {
    value: string;
    testID?: string;
    children: React.ReactNode;
  }) {
    const context = React.useContext(TabsContext);
    return React.createElement(
      Pressable,
      {
        testID,
        accessibilityState: { selected: context.value === value },
        onPress: () => context.onValueChange(value),
      },
      React.createElement(View, null, children),
    );
  };

  Tabs.Label = function TabsLabel({ children }: { children: React.ReactNode }) {
    return React.createElement(Text, null, children);
  };

  return {
    Tabs,
    useThemeColor: () => ["#22c55e", "#6b7280"],
    useToast: () => ({
      toast: {
        show: mockToastShow,
      },
    }),
  };
});

jest.mock("@shopify/flash-list", () => ({
  FlashList: ({
    data = [],
    renderItem,
    keyExtractor,
    ListHeaderComponent,
    ListEmptyComponent,
  }: {
    data?: unknown[];
    renderItem?: (params: { item: unknown; index: number }) => React.ReactNode;
    keyExtractor?: (item: unknown, index: number) => string;
    ListHeaderComponent?: React.ReactNode;
    ListEmptyComponent?: React.ReactNode;
  }) => {
    const React = require("react");
    const { View } = require("react-native");
    return React.createElement(
      View,
      { testID: "flash-list-mock" },
      ListHeaderComponent,
      data.length === 0 && renderItem ? renderItem({ item: undefined, index: 0 }) : null,
      data.length === 0
        ? ListEmptyComponent
        : data.map((item, index) =>
            React.createElement(
              View,
              { key: keyExtractor ? keyExtractor(item, index) : `item-${index}` },
              renderItem ? renderItem({ item, index }) : null,
            ),
          ),
    );
  },
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => mockResponsiveLayoutState,
}));

jest.mock("../../../hooks/files/useSelectionMode", () => ({
  useSelectionMode: () => mockSelectionModeState,
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => ({
    impact: mockHapticImpact,
    notify: mockHapticNotify,
  }),
}));

jest.mock("../../../hooks/common/useLogger", () => ({
  usePageLogger: () => ({
    logAction: mockLogAction,
    logSuccess: mockLogSuccess,
    logFailure: mockLogFailure,
  }),
}));

jest.mock("../../../hooks/gallery/useGallery", () => ({
  useGallery: () => mockGalleryState,
}));

jest.mock("../../../hooks/gallery/useAlbums", () => ({
  useAlbums: () => mockAlbumsState,
}));

jest.mock("../../../hooks/files/useFileManager", () => ({
  useFileManager: () => mockFileManagerState,
}));

jest.mock("../../../stores/gallery/useGalleryStore", () => ({
  useGalleryStore: (selector: (state: typeof mockGalleryStoreState) => unknown) =>
    selector(mockGalleryStoreState),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsStoreState) => unknown) =>
    selector(mockSettingsStoreState),
}));

jest.mock("../../../stores/files/useFileGroupStore", () => ({
  useFileGroupStore: (selector: (state: typeof mockFileGroupStoreState) => unknown) =>
    selector(mockFileGroupStoreState),
}));

jest.mock("../../../components/common/GuideTarget", () => ({
  GuideTarget: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("../../../components/gallery/ThumbnailGrid", () => ({
  ThumbnailGrid: ({
    files,
    columns,
    ListHeaderComponent,
    onPress,
    onLongPress,
    onSelect,
  }: {
    files: FitsMetadata[];
    columns: number;
    ListHeaderComponent?: React.ReactNode;
    onPress?: (file: FitsMetadata) => void;
    onLongPress?: (file: FitsMetadata) => void;
    onSelect?: (fileId: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");

    return React.createElement(
      View,
      { testID: "thumbnail-grid-mock" },
      ListHeaderComponent,
      React.createElement(
        Text,
        { testID: `thumbnail-grid-columns-${columns}` },
        `columns:${columns}`,
      ),
      files.map((file) =>
        React.createElement(
          View,
          { key: file.id },
          React.createElement(
            Pressable,
            {
              testID: `thumb-press-${file.id}`,
              onPress: () => onPress?.(file),
              onLongPress: () => onLongPress?.(file),
            },
            React.createElement(Text, null, file.filename),
          ),
          React.createElement(
            Pressable,
            { testID: `thumb-long-${file.id}`, onPress: () => onLongPress?.(file) },
            React.createElement(Text, null, `long-${file.id}`),
          ),
          React.createElement(
            Pressable,
            { testID: `thumb-select-${file.id}`, onPress: () => onSelect?.(file.id) },
            React.createElement(Text, null, `select-${file.id}`),
          ),
        ),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/GalleryHeader", () => ({
  GalleryHeader: ({
    displayCount,
    frameTypes,
    selectedCount,
    selectedImageCount,
    onSearchChange,
    onOpenMap,
    onOpenReport,
    onAddToAlbum,
    onBatchTag,
    onBatchRename,
    onCompare,
    onBatchDelete,
    onSelectAllToggle,
    onExitSelection,
  }: {
    displayCount: number;
    frameTypes: Array<{ key: string; label: string }>;
    selectedCount: number;
    selectedImageCount: number;
    onSearchChange: (query: string) => void;
    onOpenMap: () => void;
    onOpenReport: () => void;
    onAddToAlbum: () => void;
    onBatchTag: () => void;
    onBatchRename: () => void;
    onCompare: () => void;
    onBatchDelete: () => void;
    onSelectAllToggle: () => void;
    onExitSelection: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");

    return React.createElement(
      View,
      { testID: "gallery-header-mock" },
      React.createElement(Text, null, `display:${displayCount}`),
      React.createElement(Text, null, `selected:${selectedCount}`),
      React.createElement(Text, null, `selectedImages:${selectedImageCount}`),
      frameTypes.map((frameType) =>
        React.createElement(Text, { key: frameType.key }, `frame:${frameType.label}`),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-search-m31", onPress: () => onSearchChange("M31") },
        React.createElement(Text, null, "search-m31"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-map", onPress: onOpenMap },
        React.createElement(Text, null, "open-map"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-report", onPress: onOpenReport },
        React.createElement(Text, null, "open-report"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-add-to-album", onPress: onAddToAlbum },
        React.createElement(Text, null, "add-to-album"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-batch-tag", onPress: onBatchTag },
        React.createElement(Text, null, "batch-tag"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-batch-rename", onPress: onBatchRename },
        React.createElement(Text, null, "batch-rename"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-compare", onPress: onCompare },
        React.createElement(Text, null, "compare"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-open-batch-delete", onPress: onBatchDelete },
        React.createElement(Text, null, "batch-delete"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-select-all", onPress: onSelectAllToggle },
        React.createElement(Text, null, "select-all"),
      ),
      React.createElement(
        Pressable,
        { testID: "gallery-header-exit-selection", onPress: onExitSelection },
        React.createElement(Text, null, "exit-selection"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/AlbumsTabContent", () => ({
  AlbumsTabContent: ({
    albums,
    onAlbumPress,
    onAlbumAction,
    onCreateAlbum,
    onCreateSmartAlbum,
    onFindDuplicates,
  }: {
    albums: Album[];
    onAlbumPress: (album: Album) => void;
    onAlbumAction: (album: Album) => void;
    onCreateAlbum: () => void;
    onCreateSmartAlbum: () => void;
    onFindDuplicates: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");

    return React.createElement(
      View,
      { testID: "albums-tab-content-mock" },
      React.createElement(Text, null, `albums:${albums.length}`),
      React.createElement(
        Pressable,
        { testID: "albums-create-album", onPress: onCreateAlbum },
        React.createElement(Text, null, "create-album"),
      ),
      React.createElement(
        Pressable,
        { testID: "albums-create-smart-album", onPress: onCreateSmartAlbum },
        React.createElement(Text, null, "create-smart-album"),
      ),
      React.createElement(
        Pressable,
        { testID: "albums-find-duplicates", onPress: onFindDuplicates },
        React.createElement(Text, null, "find-duplicates"),
      ),
      albums.map((album) =>
        React.createElement(
          View,
          { key: album.id },
          React.createElement(Text, null, album.name),
          React.createElement(
            Pressable,
            { testID: `album-press-${album.id}`, onPress: () => onAlbumPress(album) },
            React.createElement(Text, null, `open-${album.id}`),
          ),
          React.createElement(
            Pressable,
            { testID: `album-action-${album.id}`, onPress: () => onAlbumAction(album) },
            React.createElement(Text, null, `action-${album.id}`),
          ),
        ),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/ThumbnailLoadingBanner", () => ({
  ThumbnailLoadingBanner: ({ summary }: { summary?: unknown }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(
      Text,
      { testID: "thumbnail-loading-banner-mock" },
      String(Boolean(summary)),
    );
  },
}));

jest.mock("../../../components/gallery/CreateAlbumModal", () => ({
  CreateAlbumModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: (name: string, description?: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "create-album-modal" },
      React.createElement(
        Pressable,
        {
          testID: "create-album-confirm",
          onPress: () => onConfirm("New Album", "Created in test"),
        },
        React.createElement(Text, null, "confirm-create-album"),
      ),
      React.createElement(
        Pressable,
        { testID: "create-album-close", onPress: onClose },
        React.createElement(Text, null, "close-create-album"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/AlbumActionSheet", () => ({
  AlbumActionSheet: (mockProps: {
    visible: boolean;
    onClose: () => void;
    onViewDetail: () => void;
    onRename: () => void;
    onDelete: () => void;
    onTogglePin: () => void;
    onEditNotes: () => void;
    onViewStats: () => void;
    onExport: () => void;
    onMerge: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    mockLastAlbumActionSheetProps = mockProps;
    if (!mockProps.visible) return null;
    return React.createElement(
      View,
      { testID: "album-action-sheet" },
      React.createElement(
        Pressable,
        { testID: "album-action-view-detail", onPress: mockProps.onViewDetail },
        React.createElement(Text, null, "view-detail"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-rename", onPress: mockProps.onRename },
        React.createElement(Text, null, "rename"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-delete", onPress: mockProps.onDelete },
        React.createElement(Text, null, "delete"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-toggle-pin", onPress: mockProps.onTogglePin },
        React.createElement(Text, null, "toggle-pin"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-edit-notes", onPress: mockProps.onEditNotes },
        React.createElement(Text, null, "edit-notes"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-view-stats", onPress: mockProps.onViewStats },
        React.createElement(Text, null, "view-stats"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-export", onPress: mockProps.onExport },
        React.createElement(Text, null, "export"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-merge", onPress: mockProps.onMerge },
        React.createElement(Text, null, "merge"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-action-close", onPress: mockProps.onClose },
        React.createElement(Text, null, "close"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/AlbumPickerSheet", () => ({
  AlbumPickerSheet: ({
    visible,
    albums,
    onClose,
    onSelect,
  }: {
    visible: boolean;
    albums: Album[];
    onClose: () => void;
    onSelect: (albumId: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "album-picker-sheet" },
      React.createElement(
        Pressable,
        { testID: "album-picker-close", onPress: onClose },
        React.createElement(Text, null, "close-picker"),
      ),
      albums.map((album) =>
        React.createElement(
          Pressable,
          {
            key: album.id,
            testID: `album-picker-select-${album.id}`,
            onPress: () => onSelect(album.id),
          },
          React.createElement(Text, null, album.name),
        ),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/BatchTagSheet", () => ({
  BatchTagSheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    return visible
      ? React.createElement(
          View,
          { testID: "batch-tag-sheet" },
          React.createElement(
            Pressable,
            { testID: "batch-tag-close", onPress: onClose },
            React.createElement(Text, null, "close-batch-tag"),
          ),
        )
      : null;
  },
}));

jest.mock("../../../components/gallery/BatchRenameSheet", () => ({
  BatchRenameSheet: ({
    visible,
    onClose,
    onApplyRenames,
  }: {
    visible: boolean;
    onClose: () => void;
    onApplyRenames: (ops: Array<{ fileId: string; filename: string }>) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "batch-rename-sheet" },
      React.createElement(
        Pressable,
        { testID: "batch-rename-close", onPress: onClose },
        React.createElement(Text, null, "close-rename"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "batch-rename-apply",
          onPress: () => onApplyRenames([{ fileId: "image-1", filename: "renamed.fits" }]),
        },
        React.createElement(Text, null, "apply-rename"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/IntegrationReportSheet", () => ({
  IntegrationReportSheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    return visible
      ? React.createElement(
          View,
          { testID: "integration-report-sheet" },
          React.createElement(
            Pressable,
            { testID: "integration-report-close", onPress: onClose },
            React.createElement(Text, null, "close-report"),
          ),
        )
      : null;
  },
}));

jest.mock("../../../components/gallery/SmartAlbumModal", () => ({
  SmartAlbumModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: (name: string, rules: Array<unknown>, description?: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "smart-album-modal" },
      React.createElement(
        Pressable,
        { testID: "smart-album-close", onPress: onClose },
        React.createElement(Text, null, "close-smart-album"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "smart-album-confirm",
          onPress: () =>
            onConfirm(
              "Nebula Smart Album",
              [{ field: "object", operator: "contains", value: "M" }],
              "Created in test",
            ),
        },
        React.createElement(Text, null, "confirm-smart-album"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/AlbumStatisticsSheet", () => ({
  AlbumStatisticsSheet: ({
    visible,
    albumName,
    imageCount,
    onClose,
  }: {
    visible: boolean;
    albumName: string;
    imageCount: number;
    onClose: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "album-statistics-sheet" },
      React.createElement(Text, null, `${albumName}:${imageCount}`),
      React.createElement(
        Pressable,
        { testID: "album-statistics-close", onPress: onClose },
        React.createElement(Text, null, "close-stats"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/AlbumMergeSheet", () => ({
  AlbumMergeSheet: (mockProps: {
    visible: boolean;
    onClose: () => void;
    onMerge: (targetId: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    mockLastAlbumMergeSheetProps = mockProps;
    if (!mockProps.visible) return null;
    return React.createElement(
      View,
      { testID: "album-merge-sheet" },
      React.createElement(
        Pressable,
        { testID: "album-merge-close", onPress: mockProps.onClose },
        React.createElement(Text, null, "close-merge"),
      ),
      React.createElement(
        Pressable,
        { testID: "album-merge-confirm", onPress: () => mockProps.onMerge("album-2") },
        React.createElement(Text, null, "confirm-merge"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/AlbumExportSheet", () => ({
  AlbumExportSheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    return visible
      ? React.createElement(
          View,
          { testID: "album-export-sheet" },
          React.createElement(
            Pressable,
            { testID: "album-export-close", onPress: onClose },
            React.createElement(Text, null, "close-export"),
          ),
        )
      : null;
  },
}));

jest.mock("../../../components/gallery/DuplicateImagesSheet", () => ({
  DuplicateImagesSheet: (mockProps: {
    visible: boolean;
    duplicates: DuplicateImageInfo[];
    files: FitsMetadata[];
    onClose: () => void;
    onImagePress: (imageId: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    mockLastDuplicateImagesSheetProps = mockProps;
    if (!mockProps.visible) return null;
    const targetId = mockProps.duplicates[0]?.imageId ?? mockProps.files[0]?.id;
    return React.createElement(
      View,
      { testID: "duplicate-images-sheet" },
      React.createElement(
        Pressable,
        { testID: "duplicate-images-close", onPress: mockProps.onClose },
        React.createElement(Text, null, "close-duplicates"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "duplicate-images-open-first",
          onPress: () => targetId && mockProps.onImagePress(targetId),
        },
        React.createElement(Text, null, "open-duplicate"),
      ),
    );
  },
}));

jest.mock("../../../components/common/EmptyState", () => ({
  EmptyState: ({ title }: { title: string }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, { testID: "empty-state-mock" }, title);
  },
}));

jest.mock("../../../components/common/PromptDialog", () => ({
  PromptDialog: (mockProps: {
    visible: boolean;
    title: string;
    onConfirm: (value: string) => void;
    onCancel: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (mockProps.title === "album.rename") {
      mockLastRenamePromptProps = mockProps;
    } else {
      mockLastEditNotesPromptProps = mockProps;
    }
    if (!mockProps.visible) return null;
    const value = mockProps.title === "album.rename" ? "Renamed Album" : "Updated notes";
    return React.createElement(
      View,
      { testID: `prompt-dialog-${mockProps.title}` },
      React.createElement(Text, null, mockProps.title),
      React.createElement(
        Pressable,
        {
          testID: `prompt-dialog-confirm-${mockProps.title}`,
          onPress: () => mockProps.onConfirm(value),
        },
        React.createElement(Text, null, "confirm-prompt"),
      ),
      React.createElement(
        Pressable,
        { testID: `prompt-dialog-cancel-${mockProps.title}`, onPress: mockProps.onCancel },
        React.createElement(Text, null, "cancel-prompt"),
      ),
    );
  },
}));

function makeFile(overrides: Partial<FitsMetadata> = {}): FitsMetadata {
  return {
    id: overrides.id ?? "image-1",
    filename: overrides.filename ?? "M42_Light_001.fits",
    filepath: overrides.filepath ?? `file:///${overrides.id ?? "image-1"}.fits`,
    fileSize: overrides.fileSize ?? 1024,
    importDate: overrides.importDate ?? 1_700_000_000_000,
    frameType: overrides.frameType ?? "light",
    isFavorite: overrides.isFavorite ?? false,
    tags: overrides.tags ?? [],
    albumIds: overrides.albumIds ?? [],
    sourceType: overrides.sourceType ?? "fits",
    mediaKind: overrides.mediaKind ?? "image",
    ...overrides,
  };
}

function makeAlbum(overrides: Partial<Album> = {}): Album {
  return {
    id: overrides.id ?? "album-1",
    name: overrides.name ?? "E2E Album",
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_000_000,
    imageIds: overrides.imageIds ?? ["image-1", "image-2"],
    isSmart: overrides.isSmart ?? false,
    ...overrides,
  };
}

function resetFixtures() {
  mockLastAlbumActionSheetProps = null;
  mockLastAlbumMergeSheetProps = null;
  mockLastDuplicateImagesSheetProps = null;
  mockLastRenamePromptProps = null;
  mockLastEditNotesPromptProps = null;
  const files = [
    makeFile({ id: "image-1", filename: "M42_Light_001.fits", object: "M42", filter: "Ha" }),
    makeFile({ id: "image-2", filename: "M31_Light_002.fits", object: "M31", filter: "OIII" }),
    makeFile({
      id: "video-1",
      filename: "Jupiter_001.mp4",
      filepath: "file:///video-1.mp4",
      sourceType: "video",
      mediaKind: "video",
      sourceFormat: "mp4",
      frameType: "unknown",
      durationMs: 3_000,
    }),
    makeFile({
      id: "audio-1",
      filename: "voice_001.m4a",
      filepath: "file:///audio-1.m4a",
      sourceType: "audio",
      mediaKind: "audio",
      sourceFormat: "m4a",
      frameType: "unknown",
      durationMs: 1_800,
    }),
  ];
  const albums = [
    makeAlbum({ id: "album-1", name: "E2E Album", imageIds: ["image-1", "image-2"] }),
    makeAlbum({ id: "album-2", name: "Pinned Album", imageIds: ["image-1"], isPinned: true }),
  ];

  mockSelectionModeState = {
    isSelectionMode: false,
    selectedIds: [],
    toggleSelection: jest.fn(),
    enterSelectionMode: jest.fn(),
    exitSelectionMode: jest.fn(),
    selectAll: jest.fn(),
    reconcileSelection: jest.fn(),
  };

  mockGalleryState = {
    files,
    totalCount: files.length,
    viewMode: "grid",
    gridColumns: 2,
    metadataIndex: {
      ...defaultMetadataIndex,
      objects: ["M31", "M42"],
      frameTypes: ["light", "unknown"],
    },
    groupedByDate: {
      "2025-01-02": [files[0], files[1]],
      Unknown: [files[2], files[3]],
    },
    search: jest.fn((query: string) =>
      files.filter((file) => file.filename.toLowerCase().includes(query.toLowerCase())),
    ),
  };

  mockAlbumsState = {
    albums,
    filteredAlbums: albums,
    createAlbum: jest.fn(),
    createSmartAlbum: jest.fn(),
    removeAlbum: jest.fn(),
    updateAlbum: jest.fn(),
    addImagesToAlbum: jest.fn(),
    getSuggestions: jest.fn(() => []),
    albumSearchQuery: "",
    albumSortBy: "date",
    albumSortOrder: "desc",
    setAlbumSearchQuery: jest.fn(),
    setAlbumSortBy: jest.fn(),
    setAlbumSortOrder: jest.fn(),
    toggleAlbumPin: jest.fn(),
    mergeAlbums: jest.fn<boolean, [string, string]>(() => true),
    updateAlbumNotes: jest.fn(),
    getAlbumStatistics: jest.fn((albumId: string) => ({
      albumId,
      totalExposure: 600,
      frameBreakdown: { light: 2 },
      dateRange: ["2025-01-01", "2025-01-02"],
      filterBreakdown: { Ha: 1, OIII: 1 },
      totalFileSize: 2048,
    })),
    duplicateImages: [
      {
        imageId: "image-1",
        albumIds: ["album-1", "album-2"],
        albumNames: ["E2E Album", "Pinned Album"],
      },
    ],
  };

  mockFileManagerState = {
    handleDeleteFiles: jest.fn<{ success: number; failed: number }, [string[]]>(() => ({
      success: 1,
      failed: 0,
    })),
    handleRenameFiles: jest.fn<
      { success: number; failed: number },
      [Array<{ fileId: string; filename: string }>]
    >(() => ({ success: 1, failed: 0 })),
  };

  mockGalleryStoreState = {
    setViewMode: jest.fn(),
    setFilterObject: jest.fn(),
    filterObject: "",
    setFilterFrameType: jest.fn(),
    filterFrameType: "",
    setFilterTargetId: jest.fn(),
    filterTargetId: "",
    setFilterFavoriteOnly: jest.fn(),
    filterFavoriteOnly: false,
    clearFilters: jest.fn(),
  };

  mockSettingsStoreState = {
    thumbnailShowFilename: true,
    thumbnailShowObject: false,
    thumbnailShowFilter: false,
    thumbnailShowExposure: false,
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

  mockResponsiveLayoutState = {
    isLandscape: false,
    isLandscapeTablet: false,
    contentPaddingTop: 0,
    horizontalPadding: 0,
  };

  mockFileGroupStoreState = {
    groups: [],
    fileGroupMap: {},
  };
}

function setEmptyGalleryAndAlbumFixtures() {
  mockGalleryState.files = [];
  mockGalleryState.totalCount = 0;
  mockGalleryState.groupedByDate = {};
  mockGalleryState.search.mockReturnValue([]);
  mockAlbumsState.albums = [];
  mockAlbumsState.filteredAlbums = [];
  mockAlbumsState.duplicateImages = [];
  mockSelectionModeState.selectedIds = [];
  mockSelectionModeState.isSelectionMode = false;
}

function renderScreen() {
  return render(<GalleryScreen />);
}

describe("GalleryScreen", () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    resetFixtures();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it("renders tabbed layout controls", () => {
    renderScreen();
    expect(screen.getByTestId("e2e-action-tabs__gallery-tab-images")).toBeTruthy();
    expect(screen.getByTestId("e2e-action-tabs__gallery-tab-albums")).toBeTruthy();
  });

  it("routes image, video, and audio items to the correct detail screens", () => {
    renderScreen();
    fireEvent.press(screen.getByTestId("thumb-press-image-1"));
    fireEvent.press(screen.getByTestId("thumb-press-video-1"));
    fireEvent.press(screen.getByTestId("thumb-press-audio-1"));
    expect(mockPush).toHaveBeenNthCalledWith(1, "/viewer/image-1");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/video/video-1");
    expect(mockPush).toHaveBeenNthCalledWith(3, "/video/audio-1");
  });

  it("renders the empty images state without a thumbnail grid", () => {
    setEmptyGalleryAndAlbumFixtures();
    renderScreen();
    expect(screen.getByTestId("empty-state-mock")).toHaveTextContent("gallery.noImages");
    expect(screen.getByTestId("gallery-header-mock")).toBeTruthy();
    expect(screen.queryByTestId("thumbnail-grid-mock")).toBeNull();
  });

  it("renders the empty albums shell when no albums are available", () => {
    setEmptyGalleryAndAlbumFixtures();
    renderScreen();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-albums"));

    expect(screen.getByTestId("albums-tab-content-mock")).toBeTruthy();
    expect(screen.getByText("albums:0")).toBeTruthy();
    expect(screen.queryByTestId("thumbnail-grid-mock")).toBeNull();
  });

  it("sorts custom frame types alongside built-ins", () => {
    mockSettingsStoreState.frameClassificationConfig.frameTypes = [
      ...mockSettingsStoreState.frameClassificationConfig.frameTypes,
      { key: "aaaCustom", label: "", builtin: false },
      { key: "zzzCustom", label: "zzzCustom", builtin: false },
    ];
    mockGalleryState.metadataIndex = {
      ...mockGalleryState.metadataIndex,
      frameTypes: ["zzzCustom", "aaaCustom"],
    };
    renderScreen();
    expect(screen.getByText("frame:aaaCustom")).toBeTruthy();
    expect(screen.getAllByText("frame:zzzCustom").length).toBeGreaterThan(0);
  });

  it("adjusts thumbnail columns for landscape and tablet layouts", () => {
    mockResponsiveLayoutState.isLandscape = true;
    const view = renderScreen();
    expect(screen.getByTestId("thumbnail-grid-columns-4")).toBeTruthy();

    view.unmount();
    resetFixtures();
    mockResponsiveLayoutState.isLandscapeTablet = true;
    renderScreen();
    expect(screen.getByTestId("thumbnail-grid-columns-5")).toBeTruthy();
  });

  it("renders list, folder, timeline, and albums branches", () => {
    mockGalleryState.viewMode = "list";
    const view = renderScreen();
    expect(screen.getByTestId("thumbnail-grid-columns-1")).toBeTruthy();

    view.unmount();
    resetFixtures();
    mockGalleryState.viewMode = "folder";
    mockFileGroupStoreState.groups = [
      { id: "group-1", name: "Session A", createdAt: 1, updatedAt: 1 },
    ];
    mockFileGroupStoreState.fileGroupMap = { "image-1": ["group-1"], "image-2": ["group-1"] };
    renderScreen();
    expect(screen.getByText("Session A (2)")).toBeTruthy();
    expect(screen.getByText("files.ungroupedFiles (2)")).toBeTruthy();

    view.unmount();
    resetFixtures();
    mockGalleryState.viewMode = "timeline";
    mockGalleryState.files = mockGalleryState.files.filter((file) => file.mediaKind === "image");
    renderScreen();
    expect(screen.getByText("2025-01-02")).toBeTruthy();
    expect(screen.getByText("Unknown")).toBeTruthy();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-albums"));
    expect(screen.getByTestId("albums-tab-content-mock")).toBeTruthy();
    expect(screen.getByText("E2E Album")).toBeTruthy();
  });

  it("reconciles selection when the displayed files change from search", () => {
    renderScreen();
    expect(mockSelectionModeState.reconcileSelection).toHaveBeenCalledWith([
      "image-1",
      "image-2",
      "video-1",
      "audio-1",
    ]);
    fireEvent.press(screen.getByTestId("gallery-header-search-m31"));
    expect(mockGalleryState.search).toHaveBeenCalledWith("M31");
    expect(mockSelectionModeState.reconcileSelection).toHaveBeenLastCalledWith(["image-2"]);
  });

  it("opens compare when at least two image-like items are selected", () => {
    mockSelectionModeState.isSelectionMode = true;
    mockSelectionModeState.selectedIds = ["image-1", "video-1", "image-2"];
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-compare"));
    expect(mockPush).toHaveBeenCalledWith("/compare?ids=image-1,image-2");
    expect(mockSelectionModeState.exitSelectionMode).toHaveBeenCalled();
    expect(mockLogAction).toHaveBeenCalledWith("open_compare", { selectedImageCount: 2 });
  });

  it("toggles selection when a file tile is pressed in selection mode", () => {
    mockSelectionModeState.isSelectionMode = true;
    renderScreen();
    fireEvent.press(screen.getByTestId("thumb-press-image-1"));
    expect(mockSelectionModeState.toggleSelection).toHaveBeenCalledWith("image-1");
  });

  it("does not re-enter selection mode on long press when selection is already active", () => {
    mockSelectionModeState.isSelectionMode = true;
    renderScreen();
    fireEvent.press(screen.getByTestId("thumb-long-image-1"));
    expect(mockHapticImpact).not.toHaveBeenCalled();
    expect(mockSelectionModeState.enterSelectionMode).not.toHaveBeenCalled();
  });

  it("guards compare when fewer than two image-like items are selected", () => {
    mockSelectionModeState.isSelectionMode = true;
    mockSelectionModeState.selectedIds = ["image-1", "video-1"];
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-compare"));
    expect(mockPush).not.toHaveBeenCalledWith(expect.stringContaining("/compare?ids="));
    expect(mockSelectionModeState.exitSelectionMode).toHaveBeenCalled();
    expect(mockLogFailure).toHaveBeenCalledWith("open_compare", expect.any(Error), {
      selectedImageCount: 1,
    });
  });

  it("opens the map route, the report sheet, and enters selection mode from long press", () => {
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-map"));
    fireEvent.press(screen.getByTestId("gallery-header-open-report"));
    fireEvent.press(screen.getByTestId("thumb-long-image-1"));
    expect(mockPush).toHaveBeenCalledWith("/map");
    expect(screen.getByTestId("integration-report-sheet")).toBeTruthy();
    expect(mockHapticImpact).toHaveBeenCalled();
    expect(mockSelectionModeState.enterSelectionMode).toHaveBeenCalledWith("image-1");
  });

  it("opens album picker, batch tag, and batch rename flows", () => {
    mockSelectionModeState.isSelectionMode = true;
    mockSelectionModeState.selectedIds = ["image-1", "image-2"];
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-add-to-album"));
    fireEvent.press(screen.getByTestId("album-picker-select-album-1"));
    expect(mockAlbumsState.addImagesToAlbum).toHaveBeenCalledWith("album-1", [
      "image-1",
      "image-2",
    ]);
    expect(mockSelectionModeState.exitSelectionMode).toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("gallery-header-open-batch-tag"));
    fireEvent.press(screen.getByTestId("gallery-header-open-batch-rename"));
    expect(screen.getByTestId("batch-tag-sheet")).toBeTruthy();
    expect(screen.getByTestId("batch-rename-sheet")).toBeTruthy();

    fireEvent.press(screen.getByTestId("batch-rename-apply"));
    expect(mockFileManagerState.handleRenameFiles).toHaveBeenCalledWith([
      { fileId: "image-1", filename: "renamed.fits" },
    ]);
  });

  it("confirms batch delete and handles select-all toggles", () => {
    mockSelectionModeState.isSelectionMode = true;
    mockSelectionModeState.selectedIds = ["image-1"];
    alertSpy.mockImplementation((_title, _message, buttons) => {
      const destructive = (buttons as Array<{ style?: string; onPress?: () => void }>)?.find(
        (button) => button.style === "destructive",
      );
      destructive?.onPress?.();
    });
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-batch-delete"));
    expect(Alert.alert).toHaveBeenCalled();
    expect(mockHapticNotify).toHaveBeenCalledWith("warning");
    expect(mockFileManagerState.handleDeleteFiles).toHaveBeenCalledWith(["image-1"]);

    fireEvent.press(screen.getByTestId("gallery-header-select-all"));
    expect(mockSelectionModeState.selectAll).toHaveBeenCalledWith([
      "image-1",
      "image-2",
      "video-1",
      "audio-1",
    ]);
  });

  it("ignores batch delete and select-all when there are no display files", () => {
    mockGalleryState.files = [];
    mockGalleryState.totalCount = 0;
    mockGalleryState.search.mockReturnValue([]);
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-batch-delete"));
    fireEvent.press(screen.getByTestId("gallery-header-select-all"));
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(mockSelectionModeState.selectAll).not.toHaveBeenCalled();
  });

  it("logs partial failures for batch delete and batch rename", () => {
    mockSelectionModeState.isSelectionMode = true;
    mockSelectionModeState.selectedIds = ["image-1"];
    mockFileManagerState.handleDeleteFiles.mockReturnValueOnce({ success: 0, failed: 1 });
    mockFileManagerState.handleRenameFiles.mockReturnValueOnce({ success: 0, failed: 1 });
    alertSpy.mockImplementation((_title, _message, buttons) => {
      const destructive = (buttons as Array<{ style?: string; onPress?: () => void }>)?.find(
        (button) => button.style === "destructive",
      );
      destructive?.onPress?.();
    });

    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-open-batch-delete"));
    fireEvent.press(screen.getByTestId("gallery-header-open-batch-rename"));
    fireEvent.press(screen.getByTestId("batch-rename-apply"));

    expect(mockLogFailure).toHaveBeenCalledWith("batch_delete", expect.any(Error), {
      selectedCount: 1,
      success: 0,
      failed: 1,
    });
    expect(mockLogFailure).toHaveBeenCalledWith("batch_rename", expect.any(Error), {
      operations: 1,
      success: 0,
      failed: 1,
    });
  });

  it("clears selection when all displayed files are already selected", () => {
    mockSelectionModeState.isSelectionMode = true;
    mockSelectionModeState.selectedIds = ["image-1", "image-2", "video-1", "audio-1"];
    renderScreen();
    fireEvent.press(screen.getByTestId("gallery-header-select-all"));
    expect(mockSelectionModeState.selectAll).toHaveBeenCalledWith([]);
  });

  it("creates regular and smart albums and opens duplicates", () => {
    renderScreen();
    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-albums"));
    fireEvent.press(screen.getByTestId("albums-create-album"));
    expect(screen.getByTestId("create-album-modal")).toBeTruthy();
    fireEvent.press(screen.getByTestId("create-album-confirm"));
    expect(mockAlbumsState.createAlbum).toHaveBeenCalledWith("New Album", "Created in test");

    fireEvent.press(screen.getByTestId("albums-create-smart-album"));
    expect(screen.getByTestId("smart-album-modal")).toBeTruthy();
    fireEvent.press(screen.getByTestId("smart-album-confirm"));
    expect(mockAlbumsState.createSmartAlbum).toHaveBeenCalledWith(
      "Nebula Smart Album",
      [{ field: "object", operator: "contains", value: "M" }],
      "Created in test",
    );

    fireEvent.press(screen.getByTestId("albums-find-duplicates"));
    expect(screen.getByTestId("duplicate-images-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("duplicate-images-open-first"));
    expect(mockPush).toHaveBeenCalledWith("/viewer/image-1");
  });

  it("closes gallery modals, sheets, and prompts through their onClose handlers", () => {
    renderScreen();
    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-albums"));

    fireEvent.press(screen.getByTestId("albums-create-album"));
    fireEvent.press(screen.getByTestId("create-album-close"));
    expect(screen.queryByTestId("create-album-modal")).toBeNull();

    fireEvent.press(screen.getByTestId("albums-create-smart-album"));
    fireEvent.press(screen.getByTestId("smart-album-close"));
    expect(screen.queryByTestId("smart-album-modal")).toBeNull();

    fireEvent.press(screen.getByTestId("albums-find-duplicates"));
    fireEvent.press(screen.getByTestId("duplicate-images-close"));
    expect(screen.queryByTestId("duplicate-images-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-images"));
    fireEvent.press(screen.getByTestId("gallery-header-open-add-to-album"));
    fireEvent.press(screen.getByTestId("album-picker-close"));
    expect(screen.queryByTestId("album-picker-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("gallery-header-open-batch-tag"));
    fireEvent.press(screen.getByTestId("batch-tag-close"));
    expect(screen.queryByTestId("batch-tag-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("gallery-header-open-batch-rename"));
    fireEvent.press(screen.getByTestId("batch-rename-close"));
    expect(screen.queryByTestId("batch-rename-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("gallery-header-open-report"));
    fireEvent.press(screen.getByTestId("integration-report-close"));
    expect(screen.queryByTestId("integration-report-sheet")).toBeNull();
  });

  it("safely ignores hidden action callbacks when no album or duplicate target is selected", () => {
    renderScreen();

    act(() => {
      (mockLastAlbumActionSheetProps?.onRename as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onEditNotes as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onViewStats as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onExport as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onMerge as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onDelete as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onTogglePin as (() => void) | undefined)?.();
      (mockLastAlbumActionSheetProps?.onViewDetail as (() => void) | undefined)?.();
      (mockLastAlbumMergeSheetProps?.onMerge as ((targetId: string) => void) | undefined)?.(
        "album-2",
      );
      (
        mockLastDuplicateImagesSheetProps?.onImagePress as ((imageId: string) => void) | undefined
      )?.("missing-id");
      (mockLastRenamePromptProps?.onConfirm as ((value: string) => void) | undefined)?.("Ignored");
      (mockLastEditNotesPromptProps?.onConfirm as ((value: string) => void) | undefined)?.(
        "Ignored",
      );
    });

    expect(mockAlbumsState.removeAlbum).not.toHaveBeenCalled();
    expect(mockAlbumsState.toggleAlbumPin).not.toHaveBeenCalled();
    expect(mockAlbumsState.updateAlbum).not.toHaveBeenCalled();
    expect(mockAlbumsState.updateAlbumNotes).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalledWith("/album/undefined");
  });

  it("routes album presses and album action sheet flows", () => {
    alertSpy.mockImplementation((_title, _message, buttons) => {
      const destructive = (buttons as Array<{ style?: string; onPress?: () => void }>)?.find(
        (button) => button.style === "destructive",
      );
      destructive?.onPress?.();
    });
    renderScreen();
    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-albums"));
    fireEvent.press(screen.getByTestId("album-press-album-1"));
    expect(mockPush).toHaveBeenCalledWith("/album/album-1");

    fireEvent.press(screen.getByTestId("album-action-album-2"));
    expect(screen.getByTestId("album-action-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("album-action-rename"));
    fireEvent.press(screen.getByTestId("prompt-dialog-confirm-album.rename"));
    expect(mockAlbumsState.updateAlbum).toHaveBeenCalledWith("album-2", { name: "Renamed Album" });

    fireEvent.press(screen.getByTestId("album-action-edit-notes"));
    fireEvent.press(screen.getByTestId("prompt-dialog-confirm-album.editNotes"));
    expect(mockAlbumsState.updateAlbumNotes).toHaveBeenCalledWith("album-2", "Updated notes");

    fireEvent.press(screen.getByTestId("album-action-view-stats"));
    expect(screen.getByTestId("album-statistics-sheet")).toBeTruthy();
    expect(mockAlbumsState.getAlbumStatistics).toHaveBeenCalledWith("album-2");

    fireEvent.press(screen.getByTestId("album-action-export"));
    expect(screen.getByTestId("album-export-sheet")).toBeTruthy();

    fireEvent.press(screen.getByTestId("album-action-merge"));
    expect(screen.getByTestId("album-merge-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("album-merge-confirm"));
    expect(mockAlbumsState.mergeAlbums).toHaveBeenCalledWith("album-2", "album-2");

    fireEvent.press(screen.getByTestId("album-action-view-detail"));
    expect(mockPush).toHaveBeenCalledWith("/album/album-2");

    fireEvent.press(screen.getByTestId("album-action-toggle-pin"));
    expect(mockAlbumsState.toggleAlbumPin).toHaveBeenCalledWith("album-2");

    fireEvent.press(screen.getByTestId("album-action-delete"));
    expect(mockAlbumsState.removeAlbum).toHaveBeenCalledWith("album-2");
  });

  it("handles album sheet closes, merge failures, and prompt cancels", () => {
    mockAlbumsState.mergeAlbums.mockReturnValueOnce(false);
    renderScreen();
    fireEvent.press(screen.getByTestId("e2e-action-tabs__gallery-tab-albums"));
    fireEvent.press(screen.getByTestId("album-action-album-1"));

    fireEvent.press(screen.getByTestId("album-action-toggle-pin"));
    expect(mockToastShow).toHaveBeenCalledWith({
      variant: "success",
      label: "album.pinned",
    });

    fireEvent.press(screen.getByTestId("album-action-view-stats"));
    fireEvent.press(screen.getByTestId("album-statistics-close"));
    expect(screen.queryByTestId("album-statistics-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("album-action-export"));
    fireEvent.press(screen.getByTestId("album-export-close"));
    expect(screen.queryByTestId("album-export-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("album-action-merge"));
    fireEvent.press(screen.getByTestId("album-merge-close"));
    expect(screen.queryByTestId("album-merge-sheet")).toBeNull();

    fireEvent.press(screen.getByTestId("album-action-merge"));
    fireEvent.press(screen.getByTestId("album-merge-confirm"));
    expect(mockToastShow).toHaveBeenCalledWith({
      variant: "danger",
      label: "album.mergeFailed",
    });

    fireEvent.press(screen.getByTestId("album-action-rename"));
    fireEvent.press(screen.getByTestId("prompt-dialog-cancel-album.rename"));
    expect(screen.queryByTestId("prompt-dialog-album.rename")).toBeNull();

    fireEvent.press(screen.getByTestId("album-action-edit-notes"));
    fireEvent.press(screen.getByTestId("prompt-dialog-cancel-album.editNotes"));
    expect(screen.queryByTestId("prompt-dialog-album.editNotes")).toBeNull();

    fireEvent.press(screen.getByTestId("album-action-close"));
    expect(screen.queryByTestId("album-action-sheet")).toBeNull();
  });
});
