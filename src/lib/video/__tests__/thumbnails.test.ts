describe("video thumbnails adapter", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it("delegates thumbnail generation to expo-video-thumbnails and returns a file-backed result", async () => {
    const mockGetThumbnailAsync = jest.fn(async () => ({
      uri: "file:///tmp/thumb.jpg",
      width: 320,
      height: 180,
    }));

    jest.doMock("react-native", () => ({
      Platform: { OS: "ios" },
    }));

    jest.doMock("expo-video-thumbnails", () => ({
      getThumbnailAsync: mockGetThumbnailAsync,
    }));

    const mod = require("../thumbnails") as {
      generateVideoThumbnailAsync: (
        sourceUri: string,
        options: {
          timeMs: number;
          quality?: number;
          headers?: Record<string, string>;
          backend?: "expo-video-thumbnails" | "expo-video";
        },
      ) => Promise<{
        kind: "file";
        uri: string;
        width: number;
        height: number;
        backend: "expo-video-thumbnails";
      }>;
      getPersistableVideoThumbnailUri: (result: {
        kind: "file" | "native-ref";
        uri?: string;
      }) => string | null;
      persistGeneratedVideoThumbnailAsync: (
        result:
          | {
              kind: "file";
              uri: string;
            }
          | {
              kind: "native-ref";
              image: unknown;
            },
      ) => Promise<string>;
    };

    const result = await mod.generateVideoThumbnailAsync("file:///movie.mp4", {
      timeMs: 1500,
      quality: 0.8,
      headers: { Authorization: "Bearer token" },
    });

    expect(mockGetThumbnailAsync).toHaveBeenCalledWith("file:///movie.mp4", {
      time: 1500,
      quality: 0.8,
      headers: { Authorization: "Bearer token" },
    });
    expect(result).toEqual({
      kind: "file",
      uri: "file:///tmp/thumb.jpg",
      width: 320,
      height: 180,
      backend: "expo-video-thumbnails",
    });
    expect(mod.getPersistableVideoThumbnailUri(result)).toBe("file:///tmp/thumb.jpg");
    await expect(mod.persistGeneratedVideoThumbnailAsync(result)).resolves.toBe(
      "file:///tmp/thumb.jpg",
    );
  });

  it("supports expo-video backend by returning a native-ref result and releasing the player", async () => {
    const mockGenerateThumbnailsAsync = jest.fn(async () => [
      {
        width: 640,
        height: 360,
        requestedTime: 1.5,
        actualTime: 1.48,
      },
    ]);
    const mockRelease = jest.fn();
    const mockCreateVideoPlayer = jest.fn(() => ({
      generateThumbnailsAsync: mockGenerateThumbnailsAsync,
      release: mockRelease,
    }));

    jest.doMock("react-native", () => ({
      Platform: { OS: "ios" },
    }));

    jest.doMock("expo-video-thumbnails", () => ({
      getThumbnailAsync: jest.fn(),
    }));

    jest.doMock("expo-video", () => ({
      createVideoPlayer: mockCreateVideoPlayer,
    }));

    const mockSaveAsync = jest.fn(async () => ({
      uri: "file:///cache/native-thumb.jpg",
      width: 640,
      height: 360,
    }));
    const mockRenderAsync = jest.fn(async () => ({
      saveAsync: mockSaveAsync,
    }));
    const mockManipulate = jest.fn(() => ({
      renderAsync: mockRenderAsync,
    }));

    jest.doMock("expo-image-manipulator", () => ({
      ImageManipulator: {
        manipulate: mockManipulate,
      },
      SaveFormat: {
        JPEG: "jpeg",
      },
    }));

    const mod = require("../thumbnails") as {
      generateVideoThumbnailAsync: (
        sourceUri: string,
        options: {
          timeMs: number;
          quality?: number;
          headers?: Record<string, string>;
          backend?: "expo-video-thumbnails" | "expo-video";
        },
      ) => Promise<{
        kind: "native-ref";
        width: number;
        height: number;
        backend: "expo-video";
        requestedTimeSec: number;
        actualTimeSec: number;
        image: unknown;
      }>;
      getPersistableVideoThumbnailUri: (result: {
        kind: "file" | "native-ref";
        uri?: string;
      }) => string | null;
      persistGeneratedVideoThumbnailAsync: (
        result: {
          kind: "native-ref";
          image: unknown;
        },
        options?: { quality?: number },
      ) => Promise<string>;
    };

    const result = await mod.generateVideoThumbnailAsync("file:///movie.mp4", {
      backend: "expo-video",
      timeMs: 1500,
      quality: 0.8,
      headers: { Authorization: "Bearer token" },
    });

    expect(mockCreateVideoPlayer).toHaveBeenCalledWith({
      uri: "file:///movie.mp4",
      headers: { Authorization: "Bearer token" },
    });
    expect(mockGenerateThumbnailsAsync).toHaveBeenCalledWith(1.5, {
      maxWidth: undefined,
      maxHeight: undefined,
    });
    expect(result).toMatchObject({
      kind: "native-ref",
      width: 640,
      height: 360,
      backend: "expo-video",
      requestedTimeSec: 1.5,
      actualTimeSec: 1.48,
    });
    expect(mod.getPersistableVideoThumbnailUri(result)).toBeNull();
    await expect(mod.persistGeneratedVideoThumbnailAsync(result, { quality: 0.8 })).resolves.toBe(
      "file:///cache/native-thumb.jpg",
    );
    expect(mockManipulate).toHaveBeenCalledWith(result.image);
    expect(mockRenderAsync).toHaveBeenCalledTimes(1);
    expect(mockSaveAsync).toHaveBeenCalledWith({
      format: "jpeg",
      compress: 0.8,
    });
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });
});
