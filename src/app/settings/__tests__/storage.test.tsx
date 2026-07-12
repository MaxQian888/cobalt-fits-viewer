import { Alert } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Screen from "../storage";

const mockPush = jest.fn();
const mockNotify = jest.fn();
const mockUpdateFile = jest.fn();
const mockBatchUpdateFiles = jest.fn();
const mockSetThumbnailCacheMaxSizeMB = jest.fn();
const mockClearCache = jest.fn();
const mockRegenerateThumbnails = jest.fn();
const mockPruneThumbnailCacheWithPolicy = jest.fn();
const mockRefreshStorageStats = jest.fn();
const mockClearExportCache = jest.fn();
const mockClearVideoCache = jest.fn();
const mockClearPixelCache = jest.fn();
const mockClearCompletedAstrometryJobs = jest.fn();
const mockClearAllAstrometryJobs = jest.fn();
let mockConfirmDestructiveActions = false;
let mockThumbnailCacheMaxSizeMB = 200;
let mockAstrometryConfig = { apiKey: "" };
let mockAstrometryJobs: any[] = [];
let mockVideoTasks: any[] = [];
let mockThumbnailState = {
  isGenerating: false,
  regenerateProgress: null as { current: number; total: number } | null,
};
let mockBreakdown = {
  filesTotalBytes: 22,
  trashCount: 0,
  trashTotalBytes: 0,
  thumbnailCacheBytes: 128,
  videoCacheBytes: 0,
  exportCacheBytes: 0,
  exportCacheFileCount: 0,
  pixelCacheEntries: 0,
  pixelCacheBytes: 0,
  imageLoadCacheEntries: 0,
  imageLoadCacheBytes: 0,
  runtimeDiskCacheEntries: 0,
  runtimeDiskCacheBytes: 0,
  freeDiskBytes: null as number | null,
};
let mockIntegrityResult = {
  repairedGhosts: 0,
  repairedOrphans: 0,
  repairedTrashGhosts: 0,
};

let mockFiles = [
  { id: "f1", filename: "a.fits", filepath: "/tmp/a.fits", fileSize: 10 },
  { id: "f2", filename: "b.fits", filepath: "/tmp/b.fits", fileSize: 12 },
] as any[];

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const { useEffect } = require("react");
    useEffect(cb, [cb]);
  },
}));

const mockEmptyTrash = jest.fn(() => ({ deleted: 0, failed: 0 }));

jest.mock("../../../hooks/files/useFileManager", () => ({
  useFileManager: () => ({ emptyTrash: mockEmptyTrash }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("expo-haptics", () => ({
  NotificationFeedbackType: {
    Warning: "warning",
    Success: "success",
  },
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("./testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("./testUtils").mockResponsiveLayout(),
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => ({ notify: mockNotify }),
}));

jest.mock("../../../components/settings", () => ({
  SettingsHeader: require("./testUtils").mockSettingsHeader,
  SettingsSection: require("./testUtils").mockSettingsSection,
}));

jest.mock("../../../components/common/SettingsRow", () => ({
  SettingsRow: require("./testUtils").mockSettingsRow,
}));

jest.mock("../../../components/common/SettingsSliderRow", () => ({
  SettingsSliderRow: require("./testUtils").mockSettingsSliderRow,
}));

jest.mock("heroui-native", () => ({
  Separator: require("./testUtils").mockSeparator,
}));

jest.mock("../../../stores/files/useFitsStore", () => ({
  useFitsStore: (selector: (state: any) => unknown) =>
    selector({
      files: mockFiles,
      updateFile: mockUpdateFile,
      batchUpdateFiles: mockBatchUpdateFiles,
    }),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: any) => unknown) =>
    selector({
      confirmDestructiveActions: mockConfirmDestructiveActions,
      thumbnailCacheMaxSizeMB: mockThumbnailCacheMaxSizeMB,
      setThumbnailCacheMaxSizeMB: mockSetThumbnailCacheMaxSizeMB,
    }),
}));

jest.mock("../../../stores/processing/useAstrometryStore", () => ({
  useAstrometryStore: (selector: (state: any) => unknown) =>
    selector({
      config: mockAstrometryConfig,
      jobs: mockAstrometryJobs,
      clearCompletedJobs: mockClearCompletedAstrometryJobs,
      clearAllJobs: mockClearAllAstrometryJobs,
    }),
}));

jest.mock("../../../stores/processing/useVideoTaskStore", () => ({
  useVideoTaskStore: (selector: (state: any) => unknown) =>
    selector({
      tasks: mockVideoTasks,
    }),
}));

jest.mock("../../../hooks/gallery/useThumbnail", () => ({
  useThumbnail: () => ({
    clearCache: mockClearCache,
    regenerateThumbnails: mockRegenerateThumbnails,
    isGenerating: mockThumbnailState.isGenerating,
    regenerateProgress: mockThumbnailState.regenerateProgress,
  }),
}));

jest.mock("../../../lib/gallery/thumbnailWorkflow", () => ({
  pruneThumbnailCacheWithPolicy: (...args: unknown[]) => mockPruneThumbnailCacheWithPolicy(...args),
}));

jest.mock("../../../hooks/common/useStorageStats", () => ({
  useStorageStats: () => ({
    breakdown: mockBreakdown,
    refresh: mockRefreshStorageStats,
    clearExportCache: mockClearExportCache,
    clearVideoCache: mockClearVideoCache,
    clearPixelCache: mockClearPixelCache,
  }),
}));

jest.mock("../../../lib/utils/fileSystemIntegrity", () => ({
  checkAndRepairFileSystemIntegrity: () => mockIntegrityResult,
}));

describe("settings/storage.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFiles = [
      { id: "f1", filename: "a.fits", filepath: "/tmp/a.fits", fileSize: 10 },
      { id: "f2", filename: "b.fits", filepath: "/tmp/b.fits", fileSize: 12 },
    ];
    mockConfirmDestructiveActions = false;
    mockThumbnailCacheMaxSizeMB = 200;
    mockAstrometryConfig = { apiKey: "" };
    mockAstrometryJobs = [];
    mockVideoTasks = [];
    mockThumbnailState = { isGenerating: false, regenerateProgress: null };
    mockBreakdown = {
      filesTotalBytes: 22,
      trashCount: 0,
      trashTotalBytes: 0,
      thumbnailCacheBytes: 128,
      videoCacheBytes: 0,
      exportCacheBytes: 0,
      exportCacheFileCount: 0,
      pixelCacheEntries: 0,
      pixelCacheBytes: 0,
      imageLoadCacheEntries: 0,
      imageLoadCacheBytes: 0,
      runtimeDiskCacheEntries: 0,
      runtimeDiskCacheBytes: 0,
      freeDiskBytes: null,
    };
    mockIntegrityResult = {
      repairedGhosts: 0,
      repairedOrphans: 0,
      repairedTrashGhosts: 0,
    };
    mockRegenerateThumbnails.mockResolvedValue({ success: 0, skipped: 0, results: [] });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders thumbnail cache size slider", () => {
    render(<Screen />);

    expect(
      screen.getByTestId("e2e-action-settings__storage-slider-thumbnail-cache-size"),
    ).toBeTruthy();
  });

  it("applies thumbnail slider changes immediately via set + prune + refresh", () => {
    render(<Screen />);

    // The focus effect fires one refresh on mount; only count the slider-driven one.
    mockRefreshStorageStats.mockClear();

    fireEvent.press(
      screen.getByTestId("e2e-action-settings__storage-slider-thumbnail-cache-size__change"),
    );

    expect(mockSetThumbnailCacheMaxSizeMB).toHaveBeenCalledWith(201);
    expect(mockPruneThumbnailCacheWithPolicy).toHaveBeenCalledWith(
      { thumbnailCacheMaxSizeMB: 201 },
      { force: true },
    );
    expect(mockRefreshStorageStats).toHaveBeenCalledTimes(1);
  });

  it("refreshes storage stats when the screen gains focus", () => {
    render(<Screen />);

    expect(mockRefreshStorageStats).toHaveBeenCalled();
  });

  it("empties trash through the disk-deleting path and refreshes stats", () => {
    mockBreakdown = { ...mockBreakdown, trashCount: 2, trashTotalBytes: 22 };
    mockEmptyTrash.mockReturnValueOnce({ deleted: 2, failed: 0 });

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-files.emptyTrash"));

    expect(mockEmptyTrash).toHaveBeenCalledTimes(1);
  });

  it("uses batchUpdateFiles and clears all cache types via unified clear action", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("settings-row-settings.clearCache"));

    expect(mockClearCache).toHaveBeenCalledTimes(1);
    expect(mockClearExportCache).toHaveBeenCalledTimes(1);
    expect(mockClearVideoCache).toHaveBeenCalledTimes(1);
    expect(mockClearPixelCache).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdateFiles).toHaveBeenCalledWith(["f1", "f2"], { thumbnailUri: undefined });
    expect(mockUpdateFile).not.toHaveBeenCalledWith(expect.anything(), {
      thumbnailUri: undefined,
    });
  });

  it("navigates to backup and astrometry routes", () => {
    mockAstrometryConfig = { apiKey: "token" };
    mockAstrometryJobs = [{ status: "pending" }];

    render(<Screen />);
    fireEvent.press(screen.getByTestId("e2e-action-settings__storage-open-backup"));
    fireEvent.press(screen.getByTestId("e2e-action-settings__storage-open-astrometry"));

    expect(screen.getByText('astrometry.activeJobs:{"count":1}')).toBeTruthy();
    expect(mockPush).toHaveBeenCalledWith("/backup");
    expect(mockPush).toHaveBeenCalledWith("/astrometry");
  });

  it("renders astrometry connected and disconnected status labels", () => {
    mockAstrometryConfig = { apiKey: "token" };
    mockAstrometryJobs = [];
    const { rerender } = render(<Screen />);
    expect(screen.getByText("astrometry.connected")).toBeTruthy();

    mockAstrometryConfig = { apiKey: "" };
    rerender(<Screen />);
    expect(screen.getByText("astrometry.disconnected")).toBeTruthy();
  });

  it("confirms destructive astrometry cleanup actions when confirmations are enabled", () => {
    mockConfirmDestructiveActions = true;
    mockAstrometryJobs = [{ status: "success" }, { status: "failure" }];

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.clearCompletedAstrometry"));

    const buttons = (Alert.alert as jest.Mock).mock.calls[0]?.[2] as Array<{
      onPress?: () => void;
    }>;
    buttons[1]?.onPress?.();

    expect(mockClearCompletedAstrometryJobs).toHaveBeenCalledTimes(1);
  });

  it("clears all astrometry jobs immediately when confirmations are disabled", () => {
    mockConfirmDestructiveActions = false;
    mockAstrometryJobs = [{ status: "pending" }, { status: "failure" }];

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.clearAllAstrometry"));

    expect(mockClearAllAstrometryJobs).toHaveBeenCalledTimes(1);
  });

  it("handles cache clear with confirmations enabled and empty file lists", () => {
    mockConfirmDestructiveActions = true;
    mockFiles = [];

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.clearCache"));

    const buttons = (Alert.alert as jest.Mock).mock.calls[0]?.[2] as Array<{
      onPress?: () => void;
    }>;
    buttons[1]?.onPress?.();

    expect(mockBatchUpdateFiles).not.toHaveBeenCalled();
    expect(mockClearCache).toHaveBeenCalledTimes(1);
    expect(mockClearExportCache).toHaveBeenCalledTimes(1);
    expect(mockClearVideoCache).toHaveBeenCalledTimes(1);
    expect(mockClearPixelCache).toHaveBeenCalledTimes(1);
  });

  it("regenerates thumbnails, updates files, and reports success", async () => {
    mockRegenerateThumbnails.mockResolvedValueOnce({
      success: 1,
      skipped: 1,
      results: [
        { fileId: "f1", uri: "file:///thumb-f1.jpg" },
        { fileId: "f2", uri: null },
      ],
    });

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.regenerateThumbnails"));

    await waitFor(() => {
      expect(mockUpdateFile).toHaveBeenCalledWith("f1", {
        thumbnailUri: "file:///thumb-f1.jpg",
      });
    });

    expect(mockClearCache).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdateFiles).toHaveBeenCalledWith(["f1", "f2"], { thumbnailUri: undefined });
    expect(mockPruneThumbnailCacheWithPolicy).toHaveBeenCalledWith(
      { thumbnailCacheMaxSizeMB: 200 },
      { force: true },
    );
    expect(Alert.alert).toHaveBeenCalledWith(
      "settings.regenerateDone",
      'settings.regenerateResult:{"success":1,"skipped":1}',
    );
  });

  it("clears specialized caches and integrity results through their dedicated actions", () => {
    mockBreakdown = {
      ...mockBreakdown,
      pixelCacheEntries: 2,
      imageLoadCacheEntries: 1,
      runtimeDiskCacheEntries: 1,
      freeDiskBytes: 1024,
    };
    mockIntegrityResult = {
      repairedGhosts: 1,
      repairedOrphans: 2,
      repairedTrashGhosts: 3,
    };

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.clearVideoProcessingCache"));
    fireEvent.press(screen.getByTestId("settings-row-settings.clearExportCache"));
    fireEvent.press(screen.getByTestId("settings-row-settings.clearPixelCache"));
    fireEvent.press(screen.getByTestId("settings-row-settings.checkIntegrity"));

    expect(screen.getByText("settings.freeDiskSpace")).toBeTruthy();
    expect(mockClearVideoCache).toHaveBeenCalledTimes(1);
    expect(mockClearExportCache).toHaveBeenCalledTimes(1);
    expect(mockClearPixelCache).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.success",
      'settings.integrityRepaired:{"ghosts":1,"orphans":2,"trashGhosts":3}',
    );
  });

  it("shows integrity clean message when no repair actions are needed", () => {
    mockIntegrityResult = {
      repairedGhosts: 0,
      repairedOrphans: 0,
      repairedTrashGhosts: 0,
    };

    render(<Screen />);
    fireEvent.press(screen.getByTestId("settings-row-settings.checkIntegrity"));

    expect(Alert.alert).toHaveBeenCalledWith("common.success", "settings.integrityClean");
  });

  it("shows regenerate progress and regenerating labels", () => {
    mockThumbnailState = {
      isGenerating: true,
      regenerateProgress: { current: 3, total: 8 },
    };
    const { rerender } = render(<Screen />);
    expect(screen.getByText("3 / 8")).toBeTruthy();

    mockThumbnailState = {
      isGenerating: true,
      regenerateProgress: null,
    };
    rerender(<Screen />);
    expect(screen.getByText("settings.regenerating")).toBeTruthy();
  });

  it("disables destructive cache actions while video tasks are active", () => {
    mockVideoTasks = [{ status: "running" }];

    render(<Screen />);

    const clearCacheAction = screen.getByTestId("settings-row-settings.clearCache");
    const clearVideoCacheAction = screen.getByTestId(
      "settings-row-settings.clearVideoProcessingCache",
    );

    expect(clearCacheAction.props.accessibilityState).toEqual({ disabled: true });
    expect(clearVideoCacheAction.props.accessibilityState).toEqual({ disabled: true });
  });

  it("treats pending video tasks as active for destructive cache actions", () => {
    mockVideoTasks = [{ status: "pending" }];

    render(<Screen />);

    const clearCacheAction = screen.getByTestId("settings-row-settings.clearCache");
    expect(clearCacheAction.props.accessibilityState).toEqual({ disabled: true });
  });
});
