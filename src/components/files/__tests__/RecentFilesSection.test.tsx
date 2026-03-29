import { fireEvent, render, screen } from "@testing-library/react-native";
import { RecentFilesSection } from "../RecentFilesSection";
import { useFitsStore } from "../../../stores/files/useFitsStore";

const mockResolveThumbnailUri = jest.fn();

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        "files.recentFiles": "Recent Files",
        "files.today": "Today",
        "files.yesterday": "Yesterday",
        "files.thisWeek": "This Week",
        "files.earlier": "Earlier",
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

jest.mock("../../../lib/gallery/thumbnailCache", () => ({
  resolveThumbnailUri: (...args: unknown[]) => mockResolveThumbnailUri(...args),
}));

jest.mock("heroui-native", () => {
  const { Pressable, View } = require("react-native");
  const Accordion = ({ children }: any) => <View>{children}</View>;
  Accordion.Item = ({ children }: any) => <View>{children}</View>;
  Accordion.Trigger = ({ children }: any) => <Pressable>{children}</Pressable>;
  Accordion.Indicator = () => null;
  Accordion.Content = ({ children }: any) => <View>{children}</View>;
  const Card = ({ children }: any) => <View>{children}</View>;
  Card.Body = ({ children }: any) => <View>{children}</View>;
  return {
    Accordion,
    Card,
    useThemeColor: () => "#888",
  };
});

jest.mock("expo-image", () => ({
  Image: ({ source }: { source: { uri: string } }) => {
    const React = require("react");
    const { Text } = require("react-native");
    return React.createElement(Text, { testID: "recent-file-image" }, source.uri);
  },
}));

describe("RecentFilesSection", () => {
  const onFilePress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockResolveThumbnailUri.mockReturnValue(null);
    useFitsStore.setState({ files: [] });
  });

  it("returns null when no recent files", () => {
    const { toJSON } = render(<RecentFilesSection onFilePress={onFilePress} />);
    expect(toJSON()).toBeNull();
  });

  it("renders section title when files exist", () => {
    const now = Date.now();
    useFitsStore.setState({
      files: [
        {
          id: "f1",
          filename: "test.fits",
          filepath: "/tmp/test.fits",
          fileSize: 1024,
          importDate: now - 1000,
          lastViewed: now,
          frameType: "light",
          isFavorite: false,
          tags: [],
          albumIds: [],
        } as any,
      ],
    });
    render(<RecentFilesSection onFilePress={onFilePress} />);
    expect(screen.getByText("Recent Files")).toBeTruthy();
  });

  it("renders file names", () => {
    const now = Date.now();
    useFitsStore.setState({
      files: [
        {
          id: "f1",
          filename: "m42_ha.fits",
          filepath: "/tmp/m42_ha.fits",
          fileSize: 1024,
          importDate: now - 1000,
          lastViewed: now,
          frameType: "light",
          isFavorite: false,
          tags: [],
          albumIds: [],
        } as any,
      ],
    });
    render(<RecentFilesSection onFilePress={onFilePress} />);
    expect(screen.getByText("m42_ha.fits")).toBeTruthy();
  });

  it("calls onFilePress when a recent file is pressed", () => {
    const now = Date.now();
    useFitsStore.setState({
      files: [
        {
          id: "f1",
          filename: "m31_oiii.fits",
          filepath: "/tmp/m31_oiii.fits",
          fileSize: 1024,
          importDate: now - 1000,
          lastViewed: now,
          frameType: "light",
          isFavorite: false,
          tags: [],
          albumIds: [],
        } as any,
      ],
    });

    render(<RecentFilesSection onFilePress={onFilePress} />);
    fireEvent.press(screen.getByText("m31_oiii.fits"));

    expect(onFilePress).toHaveBeenCalledWith(expect.objectContaining({ id: "f1" }));
  });

  it("renders thumbnail image when a thumbnail uri is available", () => {
    const now = Date.now();
    mockResolveThumbnailUri.mockReturnValueOnce("file:///thumbs/m31.jpg");
    useFitsStore.setState({
      files: [
        {
          id: "f1",
          filename: "m31_thumb.fits",
          filepath: "/tmp/m31_thumb.fits",
          fileSize: 1024,
          importDate: now - 1000,
          lastViewed: now,
          thumbnailUri: "file:///thumbs/m31.jpg",
          frameType: "light",
          isFavorite: false,
          tags: [],
          albumIds: [],
        } as any,
      ],
    });

    render(<RecentFilesSection onFilePress={onFilePress} />);

    expect(screen.getByTestId("recent-file-image")).toBeTruthy();
    expect(screen.getByText("file:///thumbs/m31.jpg")).toBeTruthy();
  });
});
