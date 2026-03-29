import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import TargetsScreen from "../targets";
import type { FitsMetadata, Target, TargetGroup } from "../../../lib/fits/types";

const mockPush = jest.fn();
const mockLogAction = jest.fn();
const mockLogSuccess = jest.fn();
const mockLogFailure = jest.fn();

type TargetStatsResult = {
  exposureStats: { totalExposure: number };
  completion: {
    overall: number;
    byFilter: Record<string, { planned: number; acquired: number; percent: number }>;
  };
};

let mockTargetsState: {
  targets: Target[];
  groups: TargetGroup[];
  addTarget: jest.Mock;
  addGroup: jest.Mock;
  updateGroup: jest.Mock;
  removeGroup: jest.Mock;
  removeTarget: jest.Mock;
  scanAndAutoDetect: jest.Mock;
  getTargetStats: jest.Mock<TargetStatsResult | null, [string]>;
  toggleFavorite: jest.Mock;
  togglePinned: jest.Mock;
  allTags: string[];
  allCategories: string[];
  batchSetStatus: jest.Mock;
  batchAddToGroup: jest.Mock;
  batchAddTags: jest.Mock;
};
let mockSelectionState: {
  isSelectionMode: boolean;
  selectedIds: string[];
  toggleSelection: jest.Mock;
  exitSelectionMode: jest.Mock;
  selectAll: jest.Mock;
};
let mockSearchState: {
  query: string;
  setQuery: jest.Mock;
  conditions: Record<string, unknown>;
  setConditions: jest.Mock;
  isAdvancedMode: boolean;
  setIsAdvancedMode: jest.Mock;
  results: Target[];
  suggestions: string[];
  clearAllConditions: jest.Mock;
};
let mockDuplicateState: {
  detectionResult: { groups: string[][] } | null;
  isDetecting: boolean;
  detect: jest.Mock;
  mergeDuplicates: jest.Mock;
  clearDetection: jest.Mock;
};
let mockResponsiveLayout: {
  layoutMode: "landscape-tablet" | "landscape-phone" | "portrait-phone";
  isLandscapeTablet: boolean;
  contentPaddingTop: number;
  horizontalPadding: number;
  sidePanelWidth: number;
};
let mockStatisticsState: {
  statistics: { totalTargets: number } | null;
  monthlyStats: Array<{
    month: string;
    targetsCount: number;
    framesCount: number;
    exposureSeconds: number;
  }>;
};
let mockFilesState: { files: FitsMetadata[] };
let mockSettingsStore: {
  targetSortBy: "name" | "date" | "frames" | "exposure" | "favorite";
  targetSortOrder: "asc" | "desc";
  targetActionControlMode: "icon" | "checkbox";
  targetActionSizePreset: "compact" | "standard" | "accessible";
  targetActionAutoScaleFromFont: boolean;
  setTargetSortBy: jest.Mock;
  setTargetSortOrder: jest.Mock;
};

function makeTarget(overrides: Partial<Target> = {}): Target {
  return {
    id: overrides.id ?? "target-1",
    name: overrides.name ?? "M42",
    aliases: overrides.aliases ?? [],
    type: overrides.type ?? "nebula",
    tags: overrides.tags ?? [],
    isFavorite: overrides.isFavorite ?? false,
    isPinned: overrides.isPinned ?? false,
    imageIds: overrides.imageIds ?? [],
    status: overrides.status ?? "planned",
    plannedFilters: overrides.plannedFilters ?? [],
    plannedExposure: overrides.plannedExposure ?? {},
    imageRatings: overrides.imageRatings ?? {},
    changeLog: overrides.changeLog ?? [],
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_100_000,
    category: overrides.category,
    notes: overrides.notes,
    ra: overrides.ra,
    dec: overrides.dec,
    bestImageId: overrides.bestImageId,
    recommendedEquipment: overrides.recommendedEquipment,
  };
}

function makeGroup(overrides: Partial<TargetGroup> = {}): TargetGroup {
  return {
    id: overrides.id ?? "group-1",
    name: overrides.name ?? "E2E Group",
    targetIds: overrides.targetIds ?? ["target-1"],
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_100_000,
    description: overrides.description,
    color: overrides.color ?? "#3366ff",
    icon: overrides.icon,
    isPinned: overrides.isPinned,
    sortOrder: overrides.sortOrder,
    coverImageId: overrides.coverImageId,
  };
}

function makeFile(overrides: Partial<FitsMetadata> = {}): FitsMetadata {
  return {
    id: overrides.id ?? "fits-1",
    filename: overrides.filename ?? "M42_Light_001.fits",
    filepath: overrides.filepath ?? "file:///M42_Light_001.fits",
    fileSize: overrides.fileSize ?? 1024,
    importDate: overrides.importDate ?? 1_700_000_000_000,
    frameType: overrides.frameType ?? "light",
    isFavorite: overrides.isFavorite ?? false,
    tags: overrides.tags ?? [],
    albumIds: overrides.albumIds ?? [],
    sourceType: overrides.sourceType ?? "fits",
    sourceFormat: overrides.sourceFormat ?? "fits",
    mediaKind: overrides.mediaKind ?? "image",
    object: overrides.object,
    filter: overrides.filter,
    exptime: overrides.exptime,
    targetId: overrides.targetId,
    sessionId: overrides.sessionId,
  };
}

function makeStatsResult(totalExposure: number, overall: number): TargetStatsResult {
  return {
    exposureStats: { totalExposure },
    completion: {
      overall,
      byFilter: {
        Ha: { planned: 7200, acquired: totalExposure, percent: overall },
      },
    },
  };
}

function resetFixtures() {
  const targets = [
    makeTarget({
      id: "target-1",
      name: "M42",
      aliases: ["Orion Nebula"],
      tags: ["winter"],
      isFavorite: true,
      imageIds: ["fits-1", "fits-2"],
      status: "acquiring",
      plannedFilters: ["Ha"],
      plannedExposure: { Ha: 7200 },
      category: "nebulae",
      ra: 83.8221,
      dec: -5.3911,
    }),
    makeTarget({
      id: "target-2",
      name: "M31",
      type: "galaxy",
      imageIds: ["fits-3"],
      status: "completed",
      plannedFilters: ["OIII"],
      plannedExposure: { OIII: 3600 },
      tags: ["autumn"],
      createdAt: 1_700_000_200_000,
    }),
  ];

  mockTargetsState = {
    targets,
    groups: [makeGroup()],
    addTarget: jest.fn(),
    addGroup: jest.fn(),
    updateGroup: jest.fn(),
    removeGroup: jest.fn(),
    removeTarget: jest.fn(),
    scanAndAutoDetect: jest.fn(() => ({
      scannedCount: 12,
      newCount: 3,
      updatedCount: 4,
      ambiguousCount: 1,
      skippedCount: 5,
    })),
    getTargetStats: jest.fn((targetId: string) =>
      targetId === "target-1" ? makeStatsResult(3600, 50) : makeStatsResult(5400, 100),
    ),
    toggleFavorite: jest.fn(),
    togglePinned: jest.fn(),
    allTags: ["winter", "autumn"],
    allCategories: ["nebulae"],
    batchSetStatus: jest.fn(),
    batchAddToGroup: jest.fn(),
    batchAddTags: jest.fn(),
  };

  mockSelectionState = {
    isSelectionMode: false,
    selectedIds: [],
    toggleSelection: jest.fn(),
    exitSelectionMode: jest.fn(),
    selectAll: jest.fn(),
  };

  mockSearchState = {
    query: "",
    setQuery: jest.fn(),
    conditions: {},
    setConditions: jest.fn(),
    isAdvancedMode: false,
    setIsAdvancedMode: jest.fn(),
    results: targets,
    suggestions: ["M42", "M31"],
    clearAllConditions: jest.fn(),
  };

  mockDuplicateState = {
    detectionResult: { groups: [["target-1", "target-2"]] },
    isDetecting: false,
    detect: jest.fn(),
    mergeDuplicates: jest.fn(),
    clearDetection: jest.fn(),
  };

  mockResponsiveLayout = {
    layoutMode: "landscape-tablet",
    isLandscapeTablet: true,
    contentPaddingTop: 0,
    horizontalPadding: 0,
    sidePanelWidth: 320,
  };

  mockStatisticsState = {
    statistics: { totalTargets: 2 },
    monthlyStats: [{ month: "2025-11", targetsCount: 2, framesCount: 3, exposureSeconds: 9000 }],
  };

  mockFilesState = {
    files: [
      makeFile({ id: "fits-1", targetId: "target-1", object: "M42" }),
      makeFile({ id: "fits-2", targetId: "target-1", object: "M42" }),
      makeFile({ id: "fits-3", targetId: "target-2", object: "M31" }),
    ],
  };

  mockSettingsStore = {
    targetSortBy: "name",
    targetSortOrder: "asc",
    targetActionControlMode: "icon",
    targetActionSizePreset: "standard",
    targetActionAutoScaleFromFont: true,
    setTargetSortBy: jest.fn(),
    setTargetSortOrder: jest.fn(),
  };
}

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock("heroui-native", () => {
  const React = require("react");
  const { Pressable, Text, View } = require("react-native");
  const Button = ({
    children,
    onPress,
    testID,
    isDisabled,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    testID?: string;
    isDisabled?: boolean;
  }) =>
    React.createElement(
      Pressable,
      { testID, disabled: isDisabled, onPress: isDisabled ? undefined : onPress },
      children,
    );
  Button.Label = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  const Chip = ({
    children,
    onPress,
    testID,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    testID?: string;
  }) => React.createElement(Pressable, { testID, onPress }, children);
  Chip.Label = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  const Dialog = ({
    isOpen,
    onOpenChange,
    children,
  }: {
    isOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    children?: React.ReactNode;
  }) =>
    isOpen
      ? React.createElement(
          View,
          { testID: "mock-dialog-root" },
          children,
          React.createElement(Pressable, {
            testID: "mock-dialog-dismiss",
            onPress: () => onOpenChange?.(false),
          }),
        )
      : null;
  Dialog.Portal = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  Dialog.Overlay = () => React.createElement(View, { testID: "mock-dialog-overlay" });
  Dialog.Content = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, { testID: "mock-dialog-content" }, children);
  Dialog.Title = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  Dialog.Description = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  const BottomSheet = ({
    isOpen,
    onOpenChange,
    children,
  }: {
    isOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    children?: React.ReactNode;
  }) =>
    isOpen
      ? React.createElement(
          View,
          { testID: "mock-bottom-sheet-root" },
          children,
          React.createElement(Pressable, {
            testID: "mock-bottom-sheet-dismiss",
            onPress: () => onOpenChange?.(false),
          }),
        )
      : null;
  BottomSheet.Portal = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  BottomSheet.Overlay = () => React.createElement(View, { testID: "mock-bottom-sheet-overlay" });
  BottomSheet.Content = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, { testID: "mock-bottom-sheet-content" }, children);
  BottomSheet.Title = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  BottomSheet.Close = () => React.createElement(View, { testID: "mock-bottom-sheet-close" });
  const Spinner = () => React.createElement(Text, { testID: "mock-spinner" }, "spinner");
  return { BottomSheet, Button, Chip, Dialog, Spinner };
});

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => mockResponsiveLayout,
}));

jest.mock("../../../hooks/common/useLogger", () => ({
  usePageLogger: () => ({
    logAction: mockLogAction,
    logSuccess: mockLogSuccess,
    logFailure: mockLogFailure,
  }),
}));

jest.mock("../../../hooks/files/useSelectionMode", () => ({
  useSelectionMode: () => mockSelectionState,
}));

jest.mock("../../../hooks/targets/useTargets", () => ({
  useTargets: () => mockTargetsState,
}));

jest.mock("../../../hooks/targets/useTargetStatistics", () => ({
  useTargetStatistics: () => mockStatisticsState,
}));

jest.mock("../../../hooks/targets/useTargetSearch", () => ({
  useTargetSearch: () => mockSearchState,
  useDuplicateDetection: () => mockDuplicateState,
}));

jest.mock("../../../stores/files/useFitsStore", () => ({
  useFitsStore: (selector: (state: { files: FitsMetadata[] }) => unknown) =>
    selector(mockFilesState),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsStore) => unknown) =>
    selector(mockSettingsStore),
}));

jest.mock("../../../components/common/GuideTarget", () => ({
  GuideTarget: ({ children }: { children: React.ReactNode }) => children,
}));

const mockSummaryDialogProps = jest.fn();
const mockTargetListHeaderProps = jest.fn();

jest.mock("../../../components/common/OperationSummaryDialog", () => ({
  OperationSummaryDialog: (props: Record<string, unknown>) => {
    mockSummaryDialogProps(props);
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!props.visible) return null;
    return React.createElement(
      View,
      { testID: "operation-summary-dialog" },
      React.createElement(Text, { testID: "summary-dialog-title" }, props.title),
      React.createElement(
        Pressable,
        { testID: "summary-dialog-close", onPress: props.onClose as () => void },
        React.createElement(Text, null, "close-summary"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/TargetCard", () => ({
  TargetCard: ({
    target,
    onPress,
    onLongPress,
    onToggleFavorite,
    onTogglePinned,
    isSelected,
  }: {
    target: Target;
    onPress?: () => void;
    onLongPress?: () => void;
    onToggleFavorite?: () => void;
    onTogglePinned?: () => void;
    isSelected?: boolean;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    return React.createElement(
      View,
      { testID: `target-card-${target.id}` },
      React.createElement(Text, null, `${target.name}:${String(Boolean(isSelected))}`),
      React.createElement(
        Pressable,
        { testID: `target-card-press-${target.id}`, onPress },
        React.createElement(Text, null, `open-${target.id}`),
      ),
      React.createElement(
        Pressable,
        { testID: `target-card-long-${target.id}`, onLongPress },
        React.createElement(Text, null, `select-${target.id}`),
      ),
      React.createElement(
        Pressable,
        { testID: `target-card-favorite-${target.id}`, onPress: onToggleFavorite },
        React.createElement(Text, null, `favorite-${target.id}`),
      ),
      React.createElement(
        Pressable,
        { testID: `target-card-pin-${target.id}`, onPress: onTogglePinned },
        React.createElement(Text, null, `pin-${target.id}`),
      ),
    );
  },
}));

jest.mock("../../../components/targets/TargetListHeader", () => {
  const React = require("react");
  const { Pressable, Text, View } = require("react-native");
  return {
    TargetListHeader: (props: Record<string, unknown>) => {
      mockTargetListHeaderProps(props);
      const callHandler = (name: string, ...args: unknown[]) => {
        const handler = props[name];
        if (typeof handler !== "function") return;
        if (args.length === 0) {
          handler();
          return;
        }
        handler(...args);
      };
      return React.createElement(
        View,
        { testID: "mock-target-list-header" },
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-open-stats",
            onPress: props.onShowStats as () => void,
          },
          React.createElement(Text, null, "open-stats"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-open-advanced-search",
            onPress: props.onShowAdvancedSearch as () => void,
          },
          React.createElement(Text, null, "open-advanced-search"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-open-duplicate-merge",
            onPress: props.onShowDuplicateMerge as () => void,
          },
          React.createElement(Text, null, "open-duplicate-merge"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-open-group-manager",
            onPress: props.onShowGroupManager as () => void,
          },
          React.createElement(Text, null, "open-group-manager"),
        ),
        React.createElement(
          Pressable,
          { testID: "e2e-action-tabs__targets-scan", onPress: props.onScanTargets as () => void },
          React.createElement(Text, null, "scan"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-open-add",
            onPress: props.onShowAddSheet as () => void,
          },
          React.createElement(Text, null, "add"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-save-as-group",
            onPress: props.onSaveAsGroup as () => void,
          },
          React.createElement(Text, null, "save-as-group"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "e2e-action-tabs__targets-clear-filters",
            onPress: props.onClearFilters as () => void,
          },
          React.createElement(Text, null, "clear-filters"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "filter-type-galaxy",
            onPress: () => callHandler("onFilterTypeChange", "galaxy"),
          },
          React.createElement(Text, null, "filter-type-galaxy"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "filter-status-completed",
            onPress: () => callHandler("onFilterStatusChange", "completed"),
          },
          React.createElement(Text, null, "filter-status-completed"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "filter-favorite",
            onPress: () => callHandler("onFilterFavoriteChange", true),
          },
          React.createElement(Text, null, "filter-favorite"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "filter-category-nebulae",
            onPress: () => callHandler("onFilterCategoryChange", "nebulae"),
          },
          React.createElement(Text, null, "filter-category-nebulae"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "filter-tag-winter",
            onPress: () => callHandler("onFilterTagChange", "winter"),
          },
          React.createElement(Text, null, "filter-tag-winter"),
        ),
        React.createElement(
          Pressable,
          {
            testID: "filter-group-1",
            onPress: () => callHandler("onFilterGroupIdChange", "group-1"),
          },
          React.createElement(Text, null, "filter-group-1"),
        ),
      );
    },
    TargetSearchBar: () => React.createElement(View, { testID: "mock-search-bar" }),
  };
});

jest.mock("../../../components/targets/StatisticsDashboard", () => ({
  StatisticsDashboard: ({ statistics }: { statistics: { totalTargets: number } | null }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(
      Text,
      { testID: "statistics-dashboard" },
      `stats:${statistics?.totalTargets ?? 0}`,
    );
  },
}));

jest.mock("../../../components/targets/AddTargetSheet", () => ({
  AddTargetSheet: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: (payload: Record<string, unknown>) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "add-target-sheet" },
      React.createElement(
        Pressable,
        {
          testID: "add-target-sheet-confirm",
          onPress: () =>
            onConfirm({
              name: "Rosette",
              type: "nebula",
              ra: 97.2,
              dec: 4.9,
              notes: "added in test",
            }),
        },
        React.createElement(Text, null, "confirm-add"),
      ),
      React.createElement(
        Pressable,
        { testID: "add-target-sheet-close", onPress: onClose },
        React.createElement(Text, null, "close-add"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/AdvancedSearchSheet", () => ({
  AdvancedSearchSheet: ({
    visible,
    onClose,
    onSearch,
  }: {
    visible: boolean;
    onClose: () => void;
    onSearch: (conditions: Record<string, unknown>) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "advanced-search-sheet" },
      React.createElement(
        Pressable,
        {
          testID: "advanced-search-confirm",
          onPress: () => onSearch({ query: "M42", category: "nebulae" }),
        },
        React.createElement(Text, null, "confirm-search"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "advanced-search-no-query",
          onPress: () => onSearch({ category: "nebulae" }),
        },
        React.createElement(Text, null, "confirm-search-no-query"),
      ),
      React.createElement(
        Pressable,
        { testID: "advanced-search-close", onPress: onClose },
        React.createElement(Text, null, "close-search"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/DuplicateMergeSheet", () => ({
  DuplicateMergeSheet: ({
    visible,
    onDetect,
    onMergeGroup,
    onClose,
  }: {
    visible: boolean;
    onDetect: () => void;
    onMergeGroup: (ids: string[]) => void;
    onClose: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "duplicate-merge-sheet" },
      React.createElement(
        Pressable,
        { testID: "duplicate-merge-detect", onPress: onDetect },
        React.createElement(Text, null, "detect-duplicates"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "duplicate-merge-confirm",
          onPress: () => onMergeGroup(["target-1", "target-2"]),
        },
        React.createElement(Text, null, "merge-duplicates"),
      ),
      React.createElement(
        Pressable,
        { testID: "duplicate-merge-close", onPress: onClose },
        React.createElement(Text, null, "close-duplicates"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/GroupManagerSheet", () => ({
  GroupManagerSheet: ({
    visible,
    onSelectGroup,
    onCreateGroup,
    onNavigateToGroup,
    onClose,
  }: {
    visible: boolean;
    onSelectGroup: (groupId?: string) => void;
    onCreateGroup: (name: string, description?: string, color?: string) => void;
    onNavigateToGroup: (groupId: string) => void;
    onClose: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "group-manager-sheet" },
      React.createElement(
        Pressable,
        { testID: "group-manager-select", onPress: () => onSelectGroup("group-1") },
        React.createElement(Text, null, "select-group"),
      ),
      React.createElement(
        Pressable,
        { testID: "group-manager-clear", onPress: () => onSelectGroup(undefined) },
        React.createElement(Text, null, "clear-group"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "group-manager-create",
          onPress: () => onCreateGroup("Northern Targets", "seeded", "#334455"),
        },
        React.createElement(Text, null, "create-group"),
      ),
      React.createElement(
        Pressable,
        { testID: "group-manager-navigate", onPress: () => onNavigateToGroup("group-1") },
        React.createElement(Text, null, "navigate-group"),
      ),
      React.createElement(
        Pressable,
        { testID: "group-manager-close", onPress: onClose },
        React.createElement(Text, null, "close-group"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/TargetBatchActionBar", () => ({
  TargetBatchActionBar: (props: {
    selectedCount: number;
    totalCount: number;
    onSelectAll: () => void;
    onBatchDelete: () => void;
    onBatchFavorite: () => void;
    onBatchStatus: () => void;
    onBatchGroup: () => void;
    onBatchTag: () => void;
    onExitSelectionMode: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    return React.createElement(
      View,
      { testID: "target-batch-action-bar" },
      React.createElement(Text, null, `${props.selectedCount}/${props.totalCount}`),
      React.createElement(
        Pressable,
        { testID: "batch-select-all", onPress: props.onSelectAll },
        React.createElement(Text, null, "batch-select-all"),
      ),
      React.createElement(
        Pressable,
        { testID: "batch-delete", onPress: props.onBatchDelete },
        React.createElement(Text, null, "batch-delete"),
      ),
      React.createElement(
        Pressable,
        { testID: "batch-favorite", onPress: props.onBatchFavorite },
        React.createElement(Text, null, "batch-favorite"),
      ),
      React.createElement(
        Pressable,
        { testID: "batch-status", onPress: props.onBatchStatus },
        React.createElement(Text, null, "batch-status"),
      ),
      React.createElement(
        Pressable,
        { testID: "batch-group", onPress: props.onBatchGroup },
        React.createElement(Text, null, "batch-group"),
      ),
      React.createElement(
        Pressable,
        { testID: "batch-tag", onPress: props.onBatchTag },
        React.createElement(Text, null, "batch-tag"),
      ),
      React.createElement(
        Pressable,
        { testID: "batch-exit", onPress: props.onExitSelectionMode },
        React.createElement(Text, null, "batch-exit"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/TagInput", () => ({
  TagInput: ({ onChange }: { onChange: (next: string[]) => void }) => {
    const React = require("react");
    const { Pressable, Text } = require("react-native");
    return React.createElement(
      Pressable,
      { testID: "tag-input-set", onPress: () => onChange(["narrowband", "ha"]) },
      React.createElement(Text, null, "set-tags"),
    );
  },
}));

describe("(tabs)/targets.tsx", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetFixtures();
  });

  it("opens add sheet and submits typed coordinates payload", () => {
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-add"));
    fireEvent.press(screen.getByTestId("add-target-sheet-confirm"));
    expect(mockTargetsState.addTarget).toHaveBeenCalledWith(
      "Rosette",
      "nebula",
      expect.objectContaining({
        ra: 97.2,
        dec: 4.9,
        notes: "added in test",
      }),
    );
    expect(mockLogAction).toHaveBeenCalledWith("add_target", {
      type: "nebula",
      hasCoordinates: true,
    });
  });

  it("shows full scan summary dialog", () => {
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-scan"));
    expect(mockTargetsState.scanAndAutoDetect).toHaveBeenCalled();
    expect(screen.getByTestId("operation-summary-dialog")).toBeTruthy();
    expect(screen.getByTestId("summary-dialog-title")).toHaveTextContent(
      "targets.scanSummaryTitle",
    );
    const lastCall = mockSummaryDialogProps.mock.calls.at(-1)?.[0];
    expect(lastCall?.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "targets.scanSummaryScanned", value: 12 }),
        expect.objectContaining({ label: "targets.scanSummaryAdded", value: 3 }),
        expect.objectContaining({ label: "targets.scanSummaryUpdated", value: 4 }),
        expect.objectContaining({ label: "targets.scanSummaryAmbiguous", value: 1 }),
        expect.objectContaining({ label: "targets.scanSummarySkipped", value: 5 }),
      ]),
    );
  });

  it("navigates to the dedicated stats route from the header action", () => {
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-stats"));
    expect(mockPush).toHaveBeenCalledWith("/target/stats");
  });

  it("renders target cards and wires browse-mode actions", () => {
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("target-card-press-target-1"));
    fireEvent.press(screen.getByTestId("target-card-favorite-target-1"));
    fireEvent.press(screen.getByTestId("target-card-pin-target-1"));
    expect(mockPush).toHaveBeenCalledWith("/target/target-1");
    expect(mockTargetsState.toggleFavorite).toHaveBeenCalledWith("target-1");
    expect(mockTargetsState.togglePinned).toHaveBeenCalledWith("target-1");
  });

  it("uses compact action layout only on narrow landscape phones", () => {
    render(<TargetsScreen />);
    let lastCall = mockTargetListHeaderProps.mock.calls.at(-1)?.[0];
    expect(lastCall?.useCompactHeaderActions).toBe(false);
    expect(lastCall?.useCompactFilterLayout).toBe(false);
    const reactNative = require("react-native");
    const dimensionsSpy = jest.spyOn(reactNative, "useWindowDimensions").mockReturnValue({
      width: 390,
      height: 844,
      scale: 2,
      fontScale: 1,
    });
    mockResponsiveLayout.layoutMode = "landscape-phone";
    mockResponsiveLayout.isLandscapeTablet = false;
    render(<TargetsScreen />);
    lastCall = mockTargetListHeaderProps.mock.calls.at(-1)?.[0];
    expect(lastCall?.useCompactHeaderActions).toBe(true);
    expect(lastCall?.useCompactFilterLayout).toBe(true);
    dimensionsSpy.mockRestore();
  });

  it("applies advanced search conditions and duplicate and group manager actions", () => {
    render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-advanced-search"));
    fireEvent.press(screen.getByTestId("advanced-search-confirm"));
    expect(mockSearchState.setConditions).toHaveBeenCalledWith({
      query: "M42",
      category: "nebulae",
    });
    expect(mockSearchState.setIsAdvancedMode).toHaveBeenCalledWith(true);
    expect(mockSearchState.setQuery).toHaveBeenCalledWith("M42");
    expect(mockLogAction).toHaveBeenCalledWith("advanced_search_apply", { hasQuery: true });

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-duplicate-merge"));
    expect(mockDuplicateState.detect).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("duplicate-merge-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("duplicate-merge-detect"));
    fireEvent.press(screen.getByTestId("duplicate-merge-confirm"));
    fireEvent.press(screen.getByTestId("duplicate-merge-close"));
    expect(mockDuplicateState.detect).toHaveBeenCalledTimes(2);
    expect(mockDuplicateState.mergeDuplicates).toHaveBeenCalledWith(["target-1", "target-2"]);
    expect(mockDuplicateState.clearDetection).toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-group-manager"));
    expect(screen.getByTestId("group-manager-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("group-manager-select"));
    fireEvent.press(screen.getByTestId("group-manager-create"));
    fireEvent.press(screen.getByTestId("group-manager-navigate"));
    expect(mockTargetsState.addGroup).toHaveBeenCalledWith({
      name: "Northern Targets",
      description: "seeded",
      color: "#334455",
      targetIds: [],
    });
    expect(mockPush).toHaveBeenCalledWith("/group/group-1");
  });

  it("supports advanced search without a query and clears the active group filter", () => {
    render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-advanced-search"));
    fireEvent.press(screen.getByTestId("advanced-search-no-query"));
    expect(mockSearchState.setConditions).toHaveBeenCalledWith({ category: "nebulae" });
    expect(mockSearchState.setQuery).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-group-manager"));
    fireEvent.press(screen.getByTestId("group-manager-clear"));
    fireEvent.press(screen.getByTestId("group-manager-close"));
  });

  it("treats advanced-only conditions as active filters and falls back when exposure stats are missing", () => {
    mockSelectionState.isSelectionMode = true;
    mockSettingsStore.targetSortBy = "exposure";
    mockSearchState.isAdvancedMode = true;
    mockSearchState.conditions = { categories: ["nebulae"] };
    mockTargetsState.getTargetStats = jest.fn<TargetStatsResult | null, [string]>(() => null);

    render(<TargetsScreen />);
    const lastCall = mockTargetListHeaderProps.mock.calls.at(-1)?.[0];
    expect(lastCall?.hasActiveFilters).toBe(true);

    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-1", "target-2"]);
  });

  it("saves filtered targets as a group and clears active filters", () => {
    mockSearchState.query = "M42";
    mockSearchState.results = [mockTargetsState.targets[0]];
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-save-as-group"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-clear-filters"));
    expect(mockTargetsState.addGroup).toHaveBeenCalledWith({
      name: expect.stringContaining("targets.groups.saveAsGroup"),
      targetIds: ["target-1"],
    });
    expect(mockSearchState.clearAllConditions).toHaveBeenCalled();
    expect(mockSearchState.setIsAdvancedMode).toHaveBeenCalledWith(false);
  });

  it("does not save a group when no filtered targets remain and closes route-owned sheets", () => {
    mockSearchState.query = "missing";
    mockSearchState.results = [];
    render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-save-as-group"));
    expect(mockTargetsState.addGroup).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-add"));
    fireEvent.press(screen.getByTestId("add-target-sheet-close"));

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-advanced-search"));
    fireEvent.press(screen.getByTestId("advanced-search-close"));

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-open-group-manager"));
    fireEvent.press(screen.getByTestId("group-manager-close"));
  });

  it("filters targets by each route-owned filter control", () => {
    const view = render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("filter-type-galaxy"));
    expect(screen.queryByTestId("target-card-target-1")).toBeNull();
    expect(screen.getByTestId("target-card-target-2")).toBeTruthy();

    view.unmount();
    resetFixtures();
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("filter-status-completed"));
    expect(screen.queryByTestId("target-card-target-1")).toBeNull();
    expect(screen.getByTestId("target-card-target-2")).toBeTruthy();

    view.unmount();
    resetFixtures();
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("filter-favorite"));
    expect(screen.getByTestId("target-card-target-1")).toBeTruthy();
    expect(screen.queryByTestId("target-card-target-2")).toBeNull();

    view.unmount();
    resetFixtures();
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("filter-category-nebulae"));
    expect(screen.getByTestId("target-card-target-1")).toBeTruthy();
    expect(screen.queryByTestId("target-card-target-2")).toBeNull();

    view.unmount();
    resetFixtures();
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("filter-tag-winter"));
    expect(screen.getByTestId("target-card-target-1")).toBeTruthy();
    expect(screen.queryByTestId("target-card-target-2")).toBeNull();

    view.unmount();
    resetFixtures();
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("filter-group-1"));
    expect(screen.getByTestId("target-card-target-1")).toBeTruthy();
    expect(screen.queryByTestId("target-card-target-2")).toBeNull();
  });

  it("sorts selected targets by pinned, date, frames, exposure, favorite, and descending order", () => {
    mockSelectionState.isSelectionMode = true;
    mockTargetsState.targets[1].isPinned = true;
    const view = render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-2", "target-1"]);

    view.unmount();
    resetFixtures();
    mockSelectionState.isSelectionMode = true;
    mockSettingsStore.targetSortBy = "date";
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-1", "target-2"]);

    view.unmount();
    resetFixtures();
    mockSelectionState.isSelectionMode = true;
    mockSettingsStore.targetSortBy = "frames";
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-2", "target-1"]);

    view.unmount();
    resetFixtures();
    mockSelectionState.isSelectionMode = true;
    mockSettingsStore.targetSortBy = "exposure";
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-1", "target-2"]);

    view.unmount();
    resetFixtures();
    mockSelectionState.isSelectionMode = true;
    mockSettingsStore.targetSortBy = "favorite";
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-2", "target-1"]);

    view.unmount();
    resetFixtures();
    mockSelectionState.isSelectionMode = true;
    mockSettingsStore.targetSortBy = "date";
    mockSettingsStore.targetSortOrder = "desc";
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenLastCalledWith(["target-2", "target-1"]);
  });

  it("uses selection-mode card presses to toggle selection instead of navigating", () => {
    mockSelectionState.isSelectionMode = true;
    render(<TargetsScreen />);
    fireEvent.press(screen.getByTestId("target-card-press-target-1"));
    fireEvent(screen.getByTestId("target-card-long-target-1"), "onLongPress");
    expect(mockSelectionState.toggleSelection).toHaveBeenCalledWith("target-1");
    expect(mockPush).not.toHaveBeenCalledWith("/target/target-1");
  });

  it("renders the portrait flat-list branch when split layout is disabled", () => {
    mockResponsiveLayout.layoutMode = "portrait-phone";
    mockResponsiveLayout.isLandscapeTablet = false;
    render(<TargetsScreen />);
    expect(screen.queryByTestId("statistics-dashboard")).toBeNull();
    expect(screen.getAllByTestId("flat-list-item").length).toBeGreaterThan(0);
  });

  it("performs batch favorite, status, group, and tag workflows", () => {
    mockSelectionState.isSelectionMode = true;
    mockSelectionState.selectedIds = ["target-1", "target-2"];
    render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("batch-select-all"));
    expect(mockSelectionState.selectAll).toHaveBeenCalledWith(["target-2", "target-1"]);

    fireEvent.press(screen.getByTestId("batch-favorite"));
    expect(mockTargetsState.toggleFavorite).toHaveBeenCalledWith("target-1");
    expect(mockTargetsState.toggleFavorite).toHaveBeenCalledWith("target-2");
    expect(mockSelectionState.exitSelectionMode).toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("batch-status"));
    fireEvent.press(screen.getByText("targets.completed"));
    expect(mockTargetsState.batchSetStatus).toHaveBeenCalledWith(
      ["target-1", "target-2"],
      "completed",
    );

    fireEvent.press(screen.getByTestId("batch-group"));
    fireEvent.press(screen.getByText("E2E Group"));
    expect(mockTargetsState.batchAddToGroup).toHaveBeenCalledWith(
      ["target-1", "target-2"],
      "group-1",
    );

    fireEvent.press(screen.getByTestId("batch-tag"));
    fireEvent.press(screen.getByTestId("tag-input-set"));
    fireEvent.press(screen.getByText("common.confirm"));
    expect(mockTargetsState.batchAddTags).toHaveBeenCalledWith(
      ["target-1", "target-2"],
      ["narrowband", "ha"],
    );
  });

  it("covers batch delete, dismiss handlers, and the default scan summary state", () => {
    mockSelectionState.isSelectionMode = true;
    mockSelectionState.selectedIds = ["target-1"];
    mockTargetsState.groups = [makeGroup({ color: undefined })];
    mockTargetsState.scanAndAutoDetect.mockReturnValue({
      scannedCount: 1,
      newCount: 0,
      updatedCount: 0,
      ambiguousCount: 0,
      skippedCount: 1,
    });

    render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("batch-delete"));
    expect(mockTargetsState.removeTarget).toHaveBeenCalledWith("target-1");
    expect(mockLogAction).toHaveBeenCalledWith("batch_delete", { selectedCount: 1 });
    expect(mockLogSuccess).toHaveBeenCalledWith("batch_delete", { selectedCount: 1 });

    fireEvent.press(screen.getByTestId("batch-status"));
    fireEvent.press(screen.getAllByText("common.cancel")[0]!);
    fireEvent.press(screen.getByTestId("batch-status"));
    fireEvent.press(screen.getByTestId("mock-dialog-dismiss"));

    fireEvent.press(screen.getByTestId("batch-group"));
    fireEvent.press(screen.getByTestId("mock-bottom-sheet-dismiss"));
    fireEvent.press(screen.getByTestId("batch-group"));
    fireEvent.press(screen.getByText("E2E Group"));

    fireEvent.press(screen.getByTestId("batch-tag"));
    fireEvent.press(screen.getAllByTestId("mock-bottom-sheet-dismiss").at(-1)!);

    fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-scan"));
    const lastCall = mockSummaryDialogProps.mock.calls.at(-1)?.[0];
    expect(lastCall?.status).toBe("default");
    fireEvent.press(screen.getByTestId("summary-dialog-close"));
  });

  it("covers empty-selection guards, scan failure logging, and empty group recovery", () => {
    mockSelectionState.isSelectionMode = true;
    mockSelectionState.selectedIds = [];
    mockTargetsState.groups = [];
    const view = render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("batch-status"));
    fireEvent.press(screen.getByText("targets.completed"));
    expect(mockTargetsState.batchSetStatus).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("batch-favorite"));
    expect(mockLogAction).not.toHaveBeenCalledWith("batch_toggle_favorite", expect.anything());

    fireEvent.press(screen.getByTestId("batch-group"));
    fireEvent.press(screen.getByText("targets.groups.create"));
    expect(screen.getByTestId("group-manager-sheet")).toBeTruthy();

    fireEvent.press(screen.getByTestId("batch-tag"));
    fireEvent.press(screen.getByTestId("tag-input-set"));
    fireEvent.press(screen.getAllByText("common.cancel").at(-1)!);
    fireEvent.press(screen.getByTestId("batch-exit"));
    expect(mockSelectionState.exitSelectionMode).toHaveBeenCalled();

    view.unmount();
    resetFixtures();
    mockTargetsState.scanAndAutoDetect.mockImplementation(() => {
      throw new Error("scan failed");
    });
    render(<TargetsScreen />);
    expect(() => fireEvent.press(screen.getByTestId("e2e-action-tabs__targets-scan"))).toThrow(
      "scan failed",
    );
    expect(mockLogFailure).toHaveBeenCalledWith("scan_targets", expect.any(Error));
  });

  it("guards batch delete, group, and tag follow-up actions when no targets are selected", () => {
    mockSelectionState.isSelectionMode = true;
    mockSelectionState.selectedIds = [];
    render(<TargetsScreen />);

    fireEvent.press(screen.getByTestId("batch-delete"));
    expect(mockTargetsState.removeTarget).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("batch-group"));
    fireEvent.press(screen.getByText("E2E Group"));
    expect(mockTargetsState.batchAddToGroup).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("batch-tag"));
    fireEvent.press(screen.getByTestId("tag-input-set"));
    fireEvent.press(screen.getByText("common.confirm"));
    expect(mockTargetsState.batchAddTags).not.toHaveBeenCalled();
  });
});
