import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StorageAnalyticsSheet } from "../StorageAnalyticsSheet";
import { useFileGroupStore } from "../../../stores/files/useFileGroupStore";
import { useFitsStore } from "../../../stores/files/useFitsStore";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        "files.storageAnalytics": "Storage Analytics",
        "files.diskUsage": "Disk Usage",
        "files.used": "Used",
        "files.free": "Free",
        "files.byMediaType": "By Media Type",
        "files.byFrameType": "By Frame Type",
        "files.byFolder": "By Folder",
        "files.byMonth": "By Month",
        "files.ungroupedFiles": "Ungrouped",
        "album.images": "images",
      };
      return map[key] ?? key;
    },
  }),
}));

jest.mock("../../../lib/storage", () => ({
  zustandAsyncStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("heroui-native", () => {
  const { Pressable, Text, View } = require("react-native");
  const BottomSheet = ({ isOpen, children, onOpenChange }: any) =>
    isOpen ? (
      <Pressable testID="storage-analytics-dismiss" onPress={() => onOpenChange?.(false)}>
        {children}
      </Pressable>
    ) : null;
  BottomSheet.Portal = ({ children }: any) => <View>{children}</View>;
  BottomSheet.Overlay = () => null;
  BottomSheet.Content = ({ children }: any) => <View>{children}</View>;
  BottomSheet.Title = ({ children }: any) => <Text>{children}</Text>;
  const Card = ({ children }: any) => <View>{children}</View>;
  Card.Body = ({ children }: any) => <View>{children}</View>;
  return {
    BottomSheet,
    Card,
    Separator: () => null,
    useThemeColor: () => "#888",
  };
});

jest.mock("../../../lib/utils/fileManager", () => ({
  formatFileSize: (bytes: number) => `${bytes} B`,
}));

jest.mock("../../../lib/gallery/storageAnalytics", () => ({
  analyzeStorage: jest.fn(() => ({
    totalFiles: 3,
    totalSize: 3000,
    byMediaType: [{ type: "fits", count: 2, size: 2000 }],
    byFrameType: [{ type: "light", count: 3, size: 3000 }],
    byMonth: [{ month: "2024-01", count: 3, size: 3000 }],
    byGroup: [],
    ungroupedCount: 3,
    ungroupedSize: 3000,
  })),
  getDiskUsage: jest.fn().mockResolvedValue({ free: 50000 }),
}));

describe("StorageAnalyticsSheet", () => {
  const onClose = jest.fn();
  const storageAnalyticsMock = require("../../../lib/gallery/storageAnalytics") as {
    analyzeStorage: jest.Mock;
    getDiskUsage: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useFileGroupStore.setState({ groups: [], fileGroupMap: {} });
    useFitsStore.setState({ files: [] });
  });

  it("renders title when visible", async () => {
    render(<StorageAnalyticsSheet visible onClose={onClose} />);
    await waitFor(() => {
      expect(screen.getByText("Storage Analytics")).toBeTruthy();
    });
  });

  it("does not render when not visible", () => {
    const { toJSON } = render(<StorageAnalyticsSheet visible={false} onClose={onClose} />);
    expect(toJSON()).toBeNull();
  });

  it("renders section titles", async () => {
    render(<StorageAnalyticsSheet visible onClose={onClose} />);
    await waitFor(() => {
      expect(screen.getByText("By Media Type")).toBeTruthy();
      expect(screen.getByText("By Frame Type")).toBeTruthy();
      expect(screen.getByText("By Month")).toBeTruthy();
    });
  });

  it("renders media type breakdown", async () => {
    render(<StorageAnalyticsSheet visible onClose={onClose} />);
    await waitFor(() => {
      expect(screen.getByText(/FITS/)).toBeTruthy();
    });
  });

  it("renders grouped and ungrouped folder analytics when present", async () => {
    storageAnalyticsMock.analyzeStorage.mockReturnValueOnce({
      totalFiles: 4,
      totalSize: 4096,
      byMediaType: [{ type: "fits", count: 3, size: 3000 }],
      byFrameType: [{ type: "light", count: 4, size: 4096 }],
      byMonth: [{ month: "2024-01", count: 4, size: 4096 }],
      byGroup: [{ groupId: "group-1", name: "Session A", count: 2, size: 2048 }],
      ungroupedCount: 2,
      ungroupedSize: 2048,
    });

    render(<StorageAnalyticsSheet visible onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText("By Folder")).toBeTruthy();
      expect(screen.getByText(/Session A \(2\)/)).toBeTruthy();
      expect(screen.getByText(/Ungrouped \(2\)/)).toBeTruthy();
    });
  });

  it("does not fetch disk usage when hidden", () => {
    render(<StorageAnalyticsSheet visible={false} onClose={onClose} />);

    expect(storageAnalyticsMock.getDiskUsage).not.toHaveBeenCalled();
  });

  it("hides disk usage section when disk space is unavailable", async () => {
    storageAnalyticsMock.getDiskUsage.mockResolvedValueOnce({ free: null });

    render(<StorageAnalyticsSheet visible onClose={onClose} />);

    await waitFor(() => {
      expect(storageAnalyticsMock.getDiskUsage).toHaveBeenCalled();
    });
    expect(screen.queryByText("Disk Usage")).toBeNull();
  });

  it("omits folder and month sections when analytics are empty", async () => {
    storageAnalyticsMock.analyzeStorage.mockReturnValueOnce({
      totalFiles: 1,
      totalSize: 1024,
      byMediaType: [{ type: "unknown", count: 1, size: 1024 }],
      byFrameType: [{ type: "unknown", count: 1, size: 1024 }],
      byMonth: [],
      byGroup: [],
      ungroupedCount: 0,
      ungroupedSize: 0,
    });

    render(<StorageAnalyticsSheet visible onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText("By Media Type")).toBeTruthy();
    });
    expect(screen.queryByText("By Folder")).toBeNull();
    expect(screen.queryByText("By Month")).toBeNull();
  });

  it("handles zero-sized analytics with fallback colors", async () => {
    storageAnalyticsMock.analyzeStorage.mockReturnValueOnce({
      totalFiles: 1,
      totalSize: 0,
      byMediaType: [{ type: "custom-media", count: 1, size: 0 }],
      byFrameType: [{ type: "custom-frame", count: 1, size: 0 }],
      byMonth: [],
      byGroup: [],
      ungroupedCount: 0,
      ungroupedSize: 0,
    });

    render(<StorageAnalyticsSheet visible onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText(/CUSTOM-MEDIA \(1\)/)).toBeTruthy();
      expect(screen.getByText(/custom-frame \(1\)/)).toBeTruthy();
    });
  });

  it("calls onClose when the sheet is dismissed", async () => {
    render(<StorageAnalyticsSheet visible onClose={onClose} />);

    await waitFor(() => {
      expect(storageAnalyticsMock.getDiskUsage).toHaveBeenCalled();
    });
    fireEvent.press(screen.getByTestId("storage-analytics-dismiss"));

    expect(onClose).toHaveBeenCalled();
  });
});
