import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import GroupDetailScreen from "../[id]";
import type { FitsMetadata, Target, TargetGroup } from "../../../lib/fits/types";

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockRemoveGroup = jest.fn();

let mockRouteParams = { id: "group-1" };

function makeTarget(overrides: Partial<Target> = {}): Target {
  return {
    id: overrides.id ?? "target-1",
    name: overrides.name ?? "M42",
    aliases: overrides.aliases ?? [],
    type: overrides.type ?? "nebula",
    tags: overrides.tags ?? [],
    isFavorite: overrides.isFavorite ?? false,
    isPinned: overrides.isPinned ?? false,
    imageIds: overrides.imageIds ?? ["fits-1", "fits-2"],
    status: overrides.status ?? "acquiring",
    plannedFilters: overrides.plannedFilters ?? ["Ha"],
    plannedExposure: overrides.plannedExposure ?? { Ha: 7200 },
    notes: overrides.notes ?? "",
    category: overrides.category ?? "nebulae",
    imageRatings: overrides.imageRatings ?? {},
    changeLog: overrides.changeLog ?? [],
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_100_000,
  };
}

function makeGroup(overrides: Partial<TargetGroup> = {}): TargetGroup {
  return {
    id: overrides.id ?? "group-1",
    name: overrides.name ?? "Orion Group",
    targetIds: overrides.targetIds ?? ["target-1"],
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_100_000,
    color: overrides.color ?? "#3366ff",
    description: overrides.description ?? "Bright nebula targets",
    icon: overrides.icon ?? "✨",
    isPinned: overrides.isPinned ?? true,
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
    targetId: overrides.targetId ?? "target-1",
    object: overrides.object ?? "M42",
    filter: overrides.filter ?? "Ha",
    exptime: overrides.exptime ?? 300,
    dateObs: overrides.dateObs ?? "2025-01-02T12:00:00",
  };
}

let mockTargets = [makeTarget()];
let mockFiles = [makeFile(), makeFile({ id: "fits-2", filter: "OIII", exptime: 240 })];
let mockGroups = [makeGroup()];

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockRouteParams,
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (params?.name && params?.count) return `${key}:${params.name}:${params.count}`;
      return key;
    },
  }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => ({
    contentPaddingTop: 0,
    horizontalPadding: 16,
  }),
}));

jest.mock("../../../hooks/targets/useTargets", () => ({
  useTargets: () => ({
    targets: mockTargets,
    toggleFavorite: jest.fn(),
    togglePinned: jest.fn(),
    getTargetStats: jest.fn(() => ({
      exposureStats: { totalExposure: 3600 },
      completion: { overall: 75 },
    })),
  }),
}));

jest.mock("../../../hooks/targets/useTargetStatistics", () => ({
  useTargetStatistics: () => ({
    getGroupStats: jest.fn(() => ({
      targetCount: 1,
      totalFrames: 2,
      totalExposureSeconds: 5400,
      overallCompletion: 75,
      byStatus: { acquiring: 1 },
      filterBreakdown: { Ha: { totalSeconds: 3600 } },
    })),
    formatExposureHours: (seconds: number) => `${Math.round(seconds / 3600)}h`,
  }),
}));

jest.mock("../../../stores/files/useFitsStore", () => ({
  useFitsStore: (selector: (state: { files: FitsMetadata[] }) => unknown) =>
    selector({ files: mockFiles }),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: any) => unknown) =>
    selector({
      targetActionControlMode: "icon",
      targetActionSizePreset: "standard",
      targetActionAutoScaleFromFont: true,
      timelineGrouping: "day",
    }),
}));

jest.mock("../../../stores/observation/useTargetGroupStore", () => ({
  useTargetGroupStore: (
    selector: (state: {
      groups: TargetGroup[];
      removeGroup: typeof mockRemoveGroup;
      removeTargetFromGroup: jest.Mock;
      updateGroup: jest.Mock;
    }) => unknown,
  ) =>
    selector({
      groups: mockGroups,
      removeGroup: mockRemoveGroup,
      removeTargetFromGroup: jest.fn(),
      updateGroup: jest.fn(),
    }),
}));

jest.mock("../../../components/targets/TargetCard", () => ({
  TargetCard: ({ target, onPress }: { target: Target; onPress: () => void }) => {
    const React = require("react");
    const { Pressable, Text } = require("react-native");
    return React.createElement(
      Pressable,
      { onPress },
      React.createElement(Text, null, target.name),
    );
  },
}));

jest.mock("../../../components/targets/ExposureProgress", () => ({
  ExposureProgress: ({ overallPercent }: { overallPercent: number }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, null, `progress:${overallPercent}`);
  },
}));

jest.mock("../../../components/targets/ObservationTimeline", () => ({
  ObservationTimeline: ({ files }: { files: FitsMetadata[] }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, null, `timeline:${files.length}`);
  },
}));

jest.mock("../../../components/common/EmptyState", () => ({
  EmptyState: ({ title }: { title: string }) => <>{title}</>,
}));

jest.mock("../../../lib/targets/targetInteractionUi", () => ({
  resolveTargetInteractionUi: () => ({
    buttonSize: "sm",
    iconSize: 16,
  }),
}));

describe("/group/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = { id: "group-1" };
    mockTargets = [makeTarget()];
    mockFiles = [makeFile(), makeFile({ id: "fits-2", filter: "OIII", exptime: 240 })];
    mockGroups = [makeGroup()];
  });

  it("renders group summary and lets users open a member target", () => {
    render(<GroupDetailScreen />);

    expect(screen.getByText("Orion Group")).toBeTruthy();
    expect(screen.getByText("progress:75")).toBeTruthy();
    expect(screen.getByText("timeline:2")).toBeTruthy();

    fireEvent.press(screen.getByText("M42"));
    expect(mockPush).toHaveBeenCalledWith("/target/target-1");
  });

  it("shows empty state when the group cannot be found", () => {
    mockGroups = [];

    render(<GroupDetailScreen />);

    expect(screen.getByText("common.noData")).toBeTruthy();
    fireEvent.press(screen.getByText("common.goHome"));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
