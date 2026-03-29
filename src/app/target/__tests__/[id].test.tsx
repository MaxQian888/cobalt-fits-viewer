import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import TargetDetailScreen from "../[id]";
import type { FitsMetadata, Target, TargetGroup } from "../../../lib/fits/types";

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockSetFilterTargetId = jest.fn();
const mockShareTarget = jest.fn();
const mockCalculateTargetExposure = jest.fn((..._args: unknown[]) => ({
  Ha: { count: 2, totalSeconds: 600 },
}));

let mockRouteParams = { id: "target-1" };
let mockTargetsState: {
  targets: Target[];
  getTargetStats: jest.Mock;
  updateTarget: jest.Mock;
  removeTargetCascade: jest.Mock;
  renameTargetCascade: jest.Mock;
  setStatus: jest.Mock;
  toggleFavorite: jest.Mock;
  togglePinned: jest.Mock;
  rateImage: jest.Mock;
  clearImageRating: jest.Mock;
  setBestImage: jest.Mock;
  updateEquipment: jest.Mock;
  allCategories: string[];
  allTags: string[];
  groups: TargetGroup[];
  addGroup: jest.Mock;
  getTargetGroupIds: jest.Mock;
  setTargetGroupMembership: jest.Mock;
};
let mockFilesState: { files: FitsMetadata[] };
let mockResponsiveLayout: {
  contentPaddingTop: number;
  horizontalPadding: number;
  isLandscapeTablet: boolean;
};
let mockSettingsState: {
  timelineGrouping: "day" | "week" | "month";
  targetActionControlMode: "icon" | "checkbox";
  targetActionSizePreset: "compact" | "standard" | "accessible";
  targetActionAutoScaleFromFont: boolean;
};

function makeTarget(overrides: Partial<Target> = {}): Target {
  return {
    id: overrides.id ?? "target-1",
    name: overrides.name ?? "M42",
    aliases: overrides.aliases ?? ["Orion Nebula"],
    type: overrides.type ?? "nebula",
    tags: overrides.tags ?? ["winter"],
    isFavorite: overrides.isFavorite ?? true,
    isPinned: overrides.isPinned ?? false,
    imageIds: overrides.imageIds ?? ["fits-1", "fits-2"],
    status: overrides.status ?? "acquiring",
    plannedFilters: overrides.plannedFilters ?? ["Ha"],
    plannedExposure: overrides.plannedExposure ?? { Ha: 7200 },
    notes: overrides.notes ?? "Seed notes",
    category: overrides.category ?? "nebulae",
    imageRatings: overrides.imageRatings ?? { "fits-1": 5 },
    changeLog: overrides.changeLog ?? [],
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_100_000,
    ra: overrides.ra ?? 83.8221,
    dec: overrides.dec ?? -5.3911,
    bestImageId: overrides.bestImageId ?? "fits-1",
    recommendedEquipment: overrides.recommendedEquipment ?? {
      telescope: "E2E Scope",
      camera: "E2E Camera",
      filters: ["Ha"],
    },
  };
}

function makeGroup(overrides: Partial<TargetGroup> = {}): TargetGroup {
  return {
    id: overrides.id ?? "group-1",
    name: overrides.name ?? "E2E Group",
    targetIds: overrides.targetIds ?? ["target-1"],
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_100_000,
    color: overrides.color ?? "#3366ff",
    description: overrides.description,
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
    targetId: overrides.targetId ?? "target-1",
    object: overrides.object ?? "M42",
    filter: overrides.filter ?? "Ha",
    exptime: overrides.exptime ?? 300,
    dateObs: overrides.dateObs ?? "2025-01-02T12:00:00",
  };
}

function resetFixtures() {
  mockTargetsState = {
    targets: [makeTarget()],
    getTargetStats: jest.fn(() => ({
      exposureStats: { totalExposure: 9000 },
      completion: {
        overall: 75,
        byFilter: {
          Ha: { planned: 7200, acquired: 5400, percent: 75 },
        },
      },
    })),
    updateTarget: jest.fn(),
    removeTargetCascade: jest.fn(),
    renameTargetCascade: jest.fn(),
    setStatus: jest.fn(),
    toggleFavorite: jest.fn(),
    togglePinned: jest.fn(),
    rateImage: jest.fn(),
    clearImageRating: jest.fn(),
    setBestImage: jest.fn(),
    updateEquipment: jest.fn(),
    allCategories: ["nebulae"],
    allTags: ["winter"],
    groups: [makeGroup()],
    addGroup: jest.fn(),
    getTargetGroupIds: jest.fn(() => ["group-1"]),
    setTargetGroupMembership: jest.fn(),
  };

  mockFilesState = {
    files: [
      makeFile({ id: "fits-1", filename: "M42_Light_001.fits", dateObs: "2025-01-02T12:00:00" }),
      makeFile({
        id: "fits-2",
        filename: "M42_Light_002.fits",
        filter: "OIII",
        exptime: 240,
        dateObs: "2025-01-01T12:00:00",
      }),
    ],
  };

  mockResponsiveLayout = {
    contentPaddingTop: 0,
    horizontalPadding: 16,
    isLandscapeTablet: false,
  };

  mockSettingsState = {
    timelineGrouping: "day",
    targetActionControlMode: "icon",
    targetActionSizePreset: "standard",
    targetActionAutoScaleFromFont: true,
  };
}

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockRouteParams,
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
    React.createElement(Pressable, { testID, onPress: isDisabled ? undefined : onPress }, children);
  Button.Label = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  const Card = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  Card.Body = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  Card.Header = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  Card.Title = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  Card.Description = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  Card.Footer = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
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
  const Separator = () => React.createElement(View, { testID: "separator" });
  const useThemeColor = (keys: string | string[]) =>
    Array.isArray(keys) ? ["#22c55e", "#6b7280"] : "#6b7280";
  return { Button, Card, Chip, Separator, useThemeColor };
});

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => mockResponsiveLayout,
}));

jest.mock("../../../hooks/targets/useTargets", () => ({
  useTargets: () => mockTargetsState,
}));

jest.mock("../../../stores/files/useFitsStore", () => ({
  useFitsStore: (selector: (state: { files: FitsMetadata[] }) => unknown) =>
    selector(mockFilesState),
}));

jest.mock("../../../stores/gallery/useGalleryStore", () => ({
  useGalleryStore: (
    selector: (state: { setFilterTargetId: typeof mockSetFilterTargetId }) => unknown,
  ) => selector({ setFilterTargetId: mockSetFilterTargetId }),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    selector(mockSettingsState),
}));

jest.mock("../../../components/targets/ExposureProgress", () => ({
  ExposureProgress: ({ overallPercent }: { overallPercent: number }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, { testID: "exposure-progress" }, `progress:${overallPercent}`);
  },
}));

jest.mock("../../../components/targets/EditTargetSheet", () => ({
  EditTargetSheet: ({
    visible,
    onClose,
    onSave,
    onDelete,
  }: {
    visible: boolean;
    onClose: () => void;
    onSave: (updates: Partial<Target>) => void;
    onDelete: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "edit-target-sheet" },
      React.createElement(
        Pressable,
        {
          testID: "edit-target-save",
          onPress: () =>
            onSave({ name: "M42 Revised", notes: "Updated notes", category: "bright" }),
        },
        React.createElement(Text, null, "save-target"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "edit-target-save-noop",
          onPress: () => onSave({ name: "M42" }),
        },
        React.createElement(Text, null, "save-target-noop"),
      ),
      React.createElement(
        Pressable,
        { testID: "edit-target-delete", onPress: onDelete },
        React.createElement(Text, null, "delete-target"),
      ),
      React.createElement(
        Pressable,
        { testID: "edit-target-close", onPress: onClose },
        React.createElement(Text, null, "close-target"),
      ),
    );
  },
}));

jest.mock("../../../components/sessions/PlanObservationSheet", () => ({
  PlanObservationSheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "plan-observation-sheet" },
      React.createElement(
        Pressable,
        { testID: "plan-observation-close", onPress: onClose },
        React.createElement(Text, null, "close-plan"),
      ),
    );
  },
}));

jest.mock("../../../components/gallery/ThumbnailGrid", () => ({
  ThumbnailGrid: ({
    files,
    onPress,
  }: {
    files: FitsMetadata[];
    onPress: (file: FitsMetadata) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    return React.createElement(
      View,
      { testID: "thumbnail-grid" },
      files.map((file) =>
        React.createElement(
          Pressable,
          { key: file.id, testID: `thumbnail-${file.id}`, onPress: () => onPress(file) },
          React.createElement(Text, null, file.filename),
        ),
      ),
    );
  },
}));

jest.mock("../../../components/common/EmptyState", () => ({
  EmptyState: ({ title }: { title: string }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, { testID: "empty-state" }, title);
  },
}));

jest.mock("../../../components/targets/ImageRatingSheet", () => ({
  ImageRatingSheet: ({
    visible,
    onClose,
    onRate,
    onSetBest,
  }: {
    visible: boolean;
    onClose: () => void;
    onRate: (imageId: string, rating: number) => void;
    onSetBest: (imageId: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "image-rating-sheet" },
      React.createElement(
        Pressable,
        { testID: "image-rating-rate", onPress: () => onRate("fits-2", 4) },
        React.createElement(Text, null, "rate-image"),
      ),
      React.createElement(
        Pressable,
        { testID: "image-rating-best", onPress: () => onSetBest("fits-2") },
        React.createElement(Text, null, "best-image"),
      ),
      React.createElement(
        Pressable,
        { testID: "image-rating-clear", onPress: () => onRate("fits-2", 0) },
        React.createElement(Text, null, "clear-image-rating"),
      ),
      React.createElement(
        Pressable,
        { testID: "image-rating-close", onPress: onClose },
        React.createElement(Text, null, "close-image-rating"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/BestImageSelector", () => ({
  BestImageSelector: ({
    visible,
    onClose,
    onSelect,
    onRateImage,
  }: {
    visible: boolean;
    onClose: () => void;
    onSelect: (imageId?: string) => void;
    onRateImage: (imageId: string, rating: number) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "best-image-selector" },
      React.createElement(
        Pressable,
        { testID: "best-image-select", onPress: () => onSelect("fits-2") },
        React.createElement(Text, null, "select-best"),
      ),
      React.createElement(
        Pressable,
        { testID: "best-image-rate", onPress: () => onRateImage("fits-2", 3) },
        React.createElement(Text, null, "rate-best"),
      ),
      React.createElement(
        Pressable,
        { testID: "best-image-clear", onPress: () => onRateImage("fits-2", 0) },
        React.createElement(Text, null, "clear-best"),
      ),
      React.createElement(
        Pressable,
        { testID: "best-image-unset", onPress: () => onSelect(undefined) },
        React.createElement(Text, null, "unset-best"),
      ),
      React.createElement(
        Pressable,
        { testID: "best-image-close", onPress: onClose },
        React.createElement(Text, null, "close-best"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/TargetGroupAssignmentSheet", () => ({
  TargetGroupAssignmentSheet: ({
    visible,
    onClose,
    onSave,
    onCreateGroup,
  }: {
    visible: boolean;
    onClose: () => void;
    onSave: (groupIds: string[]) => void;
    onCreateGroup: (name: string, description?: string, color?: string) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "group-assignment-sheet" },
      React.createElement(
        Pressable,
        { testID: "group-assignment-save", onPress: () => onSave(["group-1"]) },
        React.createElement(Text, null, "save-groups"),
      ),
      React.createElement(
        Pressable,
        {
          testID: "group-assignment-create",
          onPress: () => onCreateGroup("Fresh Group", "new", "#224466"),
        },
        React.createElement(Text, null, "create-group"),
      ),
      React.createElement(
        Pressable,
        { testID: "group-assignment-close", onPress: onClose },
        React.createElement(Text, null, "close-groups"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/EquipmentRecommendations", () => ({
  EquipmentRecommendations: ({
    visible,
    onClose,
    onSave,
  }: {
    visible: boolean;
    onClose: () => void;
    onSave: (equipment: { telescope?: string; camera?: string; filters?: string[] }) => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "equipment-recommendations" },
      React.createElement(
        Pressable,
        {
          testID: "equipment-save",
          onPress: () =>
            onSave({ telescope: "Widefield Scope", camera: "Mono Cam", filters: ["Ha"] }),
        },
        React.createElement(Text, null, "save-equipment"),
      ),
      React.createElement(
        Pressable,
        { testID: "equipment-close", onPress: onClose },
        React.createElement(Text, null, "close-equipment"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/EquipmentCard", () => ({
  EquipmentCard: ({ onEdit }: { onEdit: () => void }) => {
    const React = require("react");
    const { Pressable, Text } = require("react-native");
    return React.createElement(
      Pressable,
      { testID: "equipment-card-edit", onPress: onEdit },
      React.createElement(Text, null, "equipment-card"),
    );
  },
}));

jest.mock("../../../components/targets/ChangeHistorySheet", () => ({
  ChangeHistorySheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!visible) return null;
    return React.createElement(
      View,
      { testID: "change-history-sheet" },
      React.createElement(
        Pressable,
        { testID: "change-history-close", onPress: onClose },
        React.createElement(Text, null, "close-history"),
      ),
    );
  },
}));

jest.mock("../../../components/targets/FavoriteButton", () => ({
  FavoriteButton: ({
    testID,
    onToggleFavorite,
  }: {
    testID?: string;
    onToggleFavorite: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text } = require("react-native");
    return React.createElement(
      Pressable,
      { testID, onPress: onToggleFavorite },
      React.createElement(Text, null, "toggle-favorite"),
    );
  },
  PinButton: ({ testID, onTogglePinned }: { testID?: string; onTogglePinned: () => void }) => {
    const React = require("react");
    const { Pressable, Text } = require("react-native");
    return React.createElement(
      Pressable,
      { testID, onPress: onTogglePinned },
      React.createElement(Text, null, "toggle-pin"),
    );
  },
}));

jest.mock("../../../lib/targets/coordinates", () => ({
  formatCoordinates: (ra?: number, dec?: number) => `RA:${ra ?? "?"},DEC:${dec ?? "?"}`,
}));

jest.mock("../../../lib/targets/targetIcons", () => ({
  getTargetIcon: () => ({ name: "star-outline", color: "#fff" }),
}));

jest.mock("../../../lib/targets/targetExport", () => ({
  shareTarget: (...args: unknown[]) => mockShareTarget(...args),
}));

jest.mock("../../../lib/targets/targetManager", () => ({
  calculateTargetExposure: (...args: unknown[]) => mockCalculateTargetExposure(...args),
}));

describe("target/[id].tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetFixtures();
    mockRouteParams = { id: "target-1" };
  });

  it("shows the no-data state and routes back when the target is missing", () => {
    mockTargetsState.targets = [];
    render(<TargetDetailScreen />);
    expect(screen.getByText("common.noData")).toBeTruthy();
    fireEvent.press(screen.getByText("common.goHome"));
    expect(mockBack).toHaveBeenCalled();
  });

  it("renders populated details and wires favorite, pin, status, group, thumbnail, and gallery actions", () => {
    render(<TargetDetailScreen />);
    expect(screen.getByTestId("e2e-section-target__param_id-observation-history")).toBeTruthy();
    expect(screen.getByText("targets.observationHistory")).toBeTruthy();
    expect(screen.getByText("2025-01-02")).toBeTruthy();
    expect(screen.getByText("2025-01-01")).toBeTruthy();
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-toggle-favorite"));
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-toggle-pin"));
    fireEvent.press(screen.getByText("targets.completed"));
    fireEvent.press(screen.getByText("E2E Group"));
    fireEvent.press(screen.getByTestId("thumbnail-fits-1"));
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-gallery"));
    expect(mockTargetsState.toggleFavorite).toHaveBeenCalledWith("target-1");
    expect(mockTargetsState.togglePinned).toHaveBeenCalledWith("target-1");
    expect(mockTargetsState.setStatus).toHaveBeenCalledWith("target-1", "completed");
    expect(mockPush).toHaveBeenCalledWith("/group/group-1");
    expect(mockPush).toHaveBeenCalledWith("/viewer/fits-1");
    expect(mockSetFilterTargetId).toHaveBeenCalledWith("target-1");
    expect(mockPush).toHaveBeenCalledWith("/(tabs)/gallery");
    expect(screen.getByTestId("e2e-section-target__param_id-observation-history")).toBeTruthy();
  });

  it("opens route-owned sheets and persists their callbacks", () => {
    render(<TargetDetailScreen />);
    expect(screen.getByTestId("e2e-section-target__param_id-observation-history")).toBeTruthy();
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-plan"));
    expect(screen.getByTestId("plan-observation-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("plan-observation-close"));
    expect(screen.getByTestId("e2e-section-target__param_id-observation-history")).toBeTruthy();

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-edit"));
    fireEvent.press(screen.getByTestId("edit-target-save"));
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-edit"));
    fireEvent.press(screen.getByTestId("edit-target-save-noop"));
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-edit"));
    fireEvent.press(screen.getByTestId("edit-target-close"));
    expect(mockTargetsState.renameTargetCascade).toHaveBeenCalledWith("target-1", "M42 Revised");
    expect(mockTargetsState.updateTarget).toHaveBeenCalledWith("target-1", {
      notes: "Updated notes",
      category: "bright",
    });

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-ratings"));
    fireEvent.press(screen.getByTestId("image-rating-rate"));
    fireEvent.press(screen.getByTestId("image-rating-best"));
    fireEvent.press(screen.getByTestId("image-rating-clear"));
    fireEvent.press(screen.getByTestId("image-rating-close"));
    expect(mockTargetsState.rateImage).toHaveBeenCalledWith("target-1", "fits-2", 4);
    expect(mockTargetsState.setBestImage).toHaveBeenCalledWith("target-1", "fits-2");
    expect(mockTargetsState.clearImageRating).toHaveBeenCalledWith("target-1", "fits-2");

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-best-image"));
    fireEvent.press(screen.getByTestId("best-image-select"));
    fireEvent.press(screen.getByTestId("best-image-rate"));
    fireEvent.press(screen.getByTestId("best-image-clear"));
    fireEvent.press(screen.getByTestId("best-image-unset"));
    fireEvent.press(screen.getByTestId("best-image-close"));
    expect(mockTargetsState.setBestImage).toHaveBeenCalledWith("target-1", "fits-2");
    expect(mockTargetsState.setBestImage).toHaveBeenCalledWith("target-1", undefined);
    expect(mockTargetsState.rateImage).toHaveBeenCalledWith("target-1", "fits-2", 3);
    expect(mockTargetsState.clearImageRating).toHaveBeenCalledWith("target-1", "fits-2");

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-equipment"));
    fireEvent.press(screen.getByTestId("equipment-save"));
    fireEvent.press(screen.getByTestId("equipment-close"));
    expect(mockTargetsState.updateEquipment).toHaveBeenCalledWith("target-1", {
      telescope: "Widefield Scope",
      camera: "Mono Cam",
      filters: ["Ha"],
    });

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-groups"));
    fireEvent.press(screen.getByTestId("group-assignment-save"));
    fireEvent.press(screen.getByTestId("group-assignment-create"));
    fireEvent.press(screen.getByTestId("group-assignment-close"));
    expect(mockTargetsState.setTargetGroupMembership).toHaveBeenCalledWith("target-1", ["group-1"]);
    expect(mockTargetsState.addGroup).toHaveBeenCalledWith({
      name: "Fresh Group",
      description: "new",
      color: "#224466",
      targetIds: ["target-1"],
    });

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-history"));
    expect(screen.getByTestId("change-history-sheet")).toBeTruthy();
    fireEvent.press(screen.getByTestId("change-history-close"));
    expect(screen.getByTestId("e2e-section-target__param_id-observation-history")).toBeTruthy();
  });

  it("renders accessible and checkbox variants and supports direct back and equipment entry", () => {
    mockResponsiveLayout.isLandscapeTablet = true;
    mockSettingsState.targetActionControlMode = "checkbox";
    mockSettingsState.targetActionSizePreset = "accessible";
    mockTargetsState.getTargetStats.mockReturnValue(null);
    mockTargetsState.targets = [
      makeTarget({
        aliases: [],
        tags: [],
        category: undefined,
        notes: undefined,
        ra: undefined,
        dec: undefined,
        bestImageId: undefined,
      }),
    ];

    render(<TargetDetailScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-back"));
    fireEvent.press(screen.getByTestId("equipment-card-edit"));
    expect(mockBack).toHaveBeenCalled();
    expect(screen.getByTestId("equipment-recommendations")).toBeTruthy();
  });

  it("renders compact variants for category-only and tag-only metadata states", () => {
    const view = render(<TargetDetailScreen />);
    view.unmount();

    resetFixtures();
    mockSettingsState.targetActionSizePreset = "compact";
    mockTargetsState.targets = [
      makeTarget({
        aliases: [],
        category: "solo-category",
        tags: [],
        ra: undefined,
        dec: -5.3911,
      }),
    ];
    render(<TargetDetailScreen />);
    expect(screen.getByText("solo-category")).toBeTruthy();

    view.unmount();
    resetFixtures();
    mockSettingsState.targetActionSizePreset = "compact";
    mockTargetsState.groups = [];
    mockTargetsState.getTargetGroupIds.mockReturnValue([]);
    mockTargetsState.targets = [
      makeTarget({
        aliases: [],
        category: undefined,
        tags: ["solo-tag"],
        ra: undefined,
        dec: -5.3911,
      }),
    ];
    render(<TargetDetailScreen />);
    expect(screen.getByText("solo-tag")).toBeTruthy();
  });

  it("shares target details and deletes from the edit sheet", () => {
    render(<TargetDetailScreen />);
    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-share"));
    expect(mockCalculateTargetExposure).toHaveBeenCalled();
    expect(mockShareTarget).toHaveBeenCalledWith(
      expect.objectContaining({ id: "target-1" }),
      expect.objectContaining({ frameCount: 2, totalExposure: 9000 }),
    );

    fireEvent.press(screen.getByTestId("e2e-action-target__param_id-open-edit"));
    fireEvent.press(screen.getByTestId("edit-target-delete"));
    expect(mockTargetsState.removeTargetCascade).toHaveBeenCalledWith("target-1");
    expect(mockBack).toHaveBeenCalled();
  });

  it("renders the empty image state when the target has no files", () => {
    mockTargetsState.targets = [
      makeTarget({ imageIds: [], bestImageId: undefined, notes: undefined }),
    ];
    mockFilesState.files = [];
    render(<TargetDetailScreen />);
    expect(screen.getByTestId("empty-state")).toHaveTextContent("gallery.noImages");
    expect(screen.queryByTestId("e2e-action-target__param_id-open-gallery")).toBeNull();
    expect(screen.queryByTestId("e2e-section-target__param_id-observation-history")).toBeNull();
  });
});
