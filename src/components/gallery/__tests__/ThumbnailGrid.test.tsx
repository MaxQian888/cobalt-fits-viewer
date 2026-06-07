import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ThumbnailGrid } from "../ThumbnailGrid";
import type { FitsMetadata } from "../../../lib/fits/types";

const mockRequestThumbnail = jest.fn(
  (
    file: FitsMetadata,
    _priority?: string,
    _options?: { bypassCooldown?: boolean },
  ): Promise<{ fileId: string; uri: string | null; reason?: string }> =>
    Promise.resolve({ fileId: file.id, uri: null }),
);
const mockDemoteThumbnailRequest = jest.fn();
const mockResolveThumbnailUri = jest.fn(
  (_fileId: string, thumbnailUri?: string) => thumbnailUri ?? null,
);
const flashListState: {
  onViewableItemsChanged?:
    | ((event: { viewableItems: Array<Record<string, unknown>> }) => void)
    | null;
} = {};

jest.mock("@shopify/flash-list", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    FlashList: ({ data, renderItem, ListHeaderComponent, onViewableItemsChanged }: any) => {
      flashListState.onViewableItemsChanged = onViewableItemsChanged;
      return (
        <View>
          {ListHeaderComponent}
          {data.map((item: unknown, index: number) => (
            <View key={(item as { id: string }).id ?? index}>{renderItem({ item, index })}</View>
          ))}
        </View>
      );
    },
  };
});

jest.mock("../../../hooks/gallery/useThumbnailOnDemand", () => ({
  useThumbnailOnDemand: () => ({
    requestThumbnail: (
      file: FitsMetadata,
      priority?: string,
      options?: { bypassCooldown?: boolean },
    ) => mockRequestThumbnail(file, priority, options),
    resetFailed: jest.fn(),
    getMetrics: jest.fn(() => ({})),
  }),
}));

jest.mock("../../../lib/gallery/thumbnailScheduler", () => ({
  demoteThumbnailRequest: (fileId: string, priority?: string) =>
    mockDemoteThumbnailRequest(fileId, priority),
}));

jest.mock("../../../lib/gallery/thumbnailCache", () => ({
  resolveThumbnailUri: (fileId: string, thumbnailUri?: string) =>
    mockResolveThumbnailUri(fileId, thumbnailUri),
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (options) {
        return `${key}:${JSON.stringify(options)}`;
      }
      return key;
    },
  }),
}));

jest.mock("expo-image", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Image: (props: Record<string, unknown>) =>
      React.createElement(View, { testID: `expo-image-${props.recyclingKey}`, ...props }),
  };
});

const baseFile: FitsMetadata = {
  id: "f1",
  filename: "f1.fits",
  filepath: "file:///f1.fits",
  fileSize: 100,
  importDate: Date.now(),
  frameType: "light",
  isFavorite: false,
  tags: [],
  albumIds: [],
  sourceType: "fits",
  mediaKind: "image",
  thumbnailUri: "https://example.com/f1.jpg",
};

describe("ThumbnailGrid loading progress", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    flashListState.onViewableItemsChanged = null;
    mockResolveThumbnailUri.mockImplementation(
      (_fileId: string, thumbnailUri?: string) => thumbnailUri ?? null,
    );
  });

  it("reports progress summary from image loading events", () => {
    const onLoadingSummaryChange = jest.fn();
    render(
      <ThumbnailGrid
        files={[baseFile]}
        onLoadingSummaryChange={onLoadingSummaryChange}
        columns={1}
      />,
    );

    const image = screen.getByTestId("expo-image-f1");

    act(() => {
      image.props.onLoadStart?.();
      image.props.onProgress?.({ loaded: 20, total: 100 });
      image.props.onDisplay?.();
      image.props.onLoadEnd?.();
    });

    const lastSummary = onLoadingSummaryChange.mock.calls.at(-1)?.[0];
    expect(lastSummary).toBeTruthy();
    expect(lastSummary.totalCount).toBe(1);
    expect(lastSummary.completedCount).toBe(1);
    expect(lastSummary.loadingCount).toBe(0);
    expect(lastSummary.progress).toBe(1);
  });

  it("shows stage fallback when byte progress is unavailable", () => {
    render(<ThumbnailGrid files={[baseFile]} columns={1} />);
    const image = screen.getByTestId("expo-image-f1");

    act(() => {
      image.props.onLoadStart?.();
      image.props.onLoad?.();
    });

    expect(screen.getByText("gallery.thumbnailStageDecoding")).toBeTruthy();
  });

  it("shows error state when image loading fails", () => {
    render(<ThumbnailGrid files={[baseFile]} columns={1} />);
    const image = screen.getByTestId("expo-image-f1");

    act(() => {
      image.props.onError?.({ error: "network" });
    });

    expect(screen.getByText("gallery.thumbnailStageError")).toBeTruthy();
  });
});

describe("ThumbnailGrid selection", () => {
  it("marks selected items using Set-based lookup", () => {
    const file2: FitsMetadata = {
      ...baseFile,
      id: "f2",
      filename: "f2.fits",
      filepath: "file:///f2.fits",
      thumbnailUri: "https://example.com/f2.jpg",
    };
    const onSelect = jest.fn();
    render(
      <ThumbnailGrid
        files={[baseFile, file2]}
        columns={2}
        selectionMode
        selectedIds={["f1"]}
        onSelect={onSelect}
      />,
    );

    const img1 = screen.getByTestId("expo-image-f1");
    const img2 = screen.getByTestId("expo-image-f2");
    expect(img1).toBeTruthy();
    expect(img2).toBeTruthy();
  });

  it("exposes stable e2e selectors for file tiles", () => {
    const onPress = jest.fn();
    render(<ThumbnailGrid files={[baseFile]} columns={1} onPress={onPress} />);

    act(() => {
      fireEvent.press(screen.getByTestId("e2e-item-tabs__gallery-file-f1"));
    });

    expect(onPress).toHaveBeenCalledWith(baseFile);
  });
});

describe("ThumbnailGrid prioritized requests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    flashListState.onViewableItemsChanged = null;
    mockResolveThumbnailUri.mockReturnValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function makeFiles(count: number): FitsMetadata[] {
    return Array.from({ length: count }, (_, index) => ({
      ...baseFile,
      id: `f${index + 1}`,
      filename: `f${index + 1}.fits`,
      filepath: `file:///f${index + 1}.fits`,
      thumbnailUri: undefined,
    }));
  }

  function callIds(): Array<[string, unknown]> {
    return mockRequestThumbnail.mock.calls.map(([file, priority]) => [
      (file as FitsMetadata).id,
      priority,
    ]);
  }

  it("requests visible items immediately and defers nearby/background until scroll settles", () => {
    const files = makeFiles(5);

    render(<ThumbnailGrid files={files} columns={1} />);
    mockRequestThumbnail.mockClear();

    act(() => {
      flashListState.onViewableItemsChanged?.({
        viewableItems: [{ item: files[1], index: 1, isViewable: true }],
      });
    });

    // Only the visible item enqueues immediately.
    expect(callIds()).toEqual([["f2", "visible"]]);

    act(() => {
      jest.advanceTimersByTime(250);
    });

    expect(callIds()).toEqual([
      ["f2", "visible"],
      ["f1", "nearby"],
      ["f3", "nearby"],
      ["f4", "nearby"],
      ["f5", "background"],
    ]);
  });

  it("only runs the deferred sweep for the last window during a fast fling", () => {
    const files = makeFiles(10);

    render(<ThumbnailGrid files={files} columns={1} />);
    mockRequestThumbnail.mockClear();

    act(() => {
      flashListState.onViewableItemsChanged?.({
        viewableItems: [{ item: files[0], index: 0, isViewable: true }],
      });
    });
    act(() => {
      jest.advanceTimersByTime(50); // not settled yet
      flashListState.onViewableItemsChanged?.({
        viewableItems: [{ item: files[7], index: 7, isViewable: true }],
      });
    });

    // Both visible items requested immediately, but no nearby/background yet.
    expect(callIds()).toEqual([
      ["f1", "visible"],
      ["f8", "visible"],
    ]);

    act(() => {
      jest.advanceTimersByTime(250);
    });

    // Sweep ran once, for the second window only (nearby of f8 = f6..f10).
    const nearby = callIds().filter(([, p]) => p === "nearby");
    expect(nearby).toEqual([
      ["f6", "nearby"],
      ["f7", "nearby"],
      ["f9", "nearby"],
      ["f10", "nearby"],
    ]);
  });

  it("demotes queued requests for items that scrolled out of the window", () => {
    const files = makeFiles(12);

    render(<ThumbnailGrid files={files} columns={1} />);

    act(() => {
      flashListState.onViewableItemsChanged?.({
        viewableItems: [{ item: files[0], index: 0, isViewable: true }],
      });
    });
    act(() => {
      flashListState.onViewableItemsChanged?.({
        viewableItems: [{ item: files[10], index: 10, isViewable: true }],
      });
    });

    // First window covered indices 0..2 (visible 0 + 2 nearby rows); after the
    // jump to index 10, those left the new window (8..12) and get demoted.
    const demoted = mockDemoteThumbnailRequest.mock.calls.map(([id, p]) => [id, p]);
    expect(demoted).toEqual([
      ["f1", "background"],
      ["f2", "background"],
      ["f3", "background"],
    ]);
  });

  it("shows a retry affordance for failed thumbnails and retries with bypassCooldown", async () => {
    const files = makeFiles(1);
    mockRequestThumbnail.mockImplementation((file: FitsMetadata) =>
      Promise.resolve({ fileId: file.id, uri: null, reason: "corrupt" }),
    );

    render(<ThumbnailGrid files={files} columns={1} />);

    await act(async () => {
      flashListState.onViewableItemsChanged?.({
        viewableItems: [{ item: files[0], index: 0, isViewable: true }],
      });
      await Promise.resolve();
    });

    const retry = screen.getByTestId("thumbnail-retry-f1");
    expect(retry).toBeTruthy();
    expect(screen.getByText("gallery.thumbnailRetry")).toBeTruthy();

    mockRequestThumbnail.mockClear();
    await act(async () => {
      fireEvent.press(retry);
      await Promise.resolve();
    });

    expect(mockRequestThumbnail).toHaveBeenCalledWith(
      expect.objectContaining({ id: "f1" }),
      "visible",
      {
        bypassCooldown: true,
      },
    );
  });
});
