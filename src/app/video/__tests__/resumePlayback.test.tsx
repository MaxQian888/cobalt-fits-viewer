import React from "react";
import { act, render, waitFor } from "@testing-library/react-native";
import { StatusBar } from "react-native";
import VideoDetailScreen from "../[id]";
import { useFitsStore } from "../../../stores/files/useFitsStore";
import { useSettingsStore } from "../../../stores/app/useSettingsStore";

jest.spyOn(StatusBar, "setHidden").mockImplementation(jest.fn());

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();

const mockPlayer = {
  addListener: jest.fn(() => ({ remove: jest.fn() })),
  play: jest.fn(),
  pause: jest.fn(),
  seekBy: jest.fn(),
  replay: jest.fn(),
  playing: false,
  muted: false,
  volume: 1,
  loop: false,
  playbackRate: 1,
  currentTime: 0,
  status: "readyToPlay",
  timeUpdateEventInterval: 0.2,
  availableAudioTracks: [] as unknown[],
  availableSubtitleTracks: [] as unknown[],
  audioTrack: null as unknown,
  subtitleTrack: null as unknown,
};

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "video-1" }),
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
  }),
}));

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => ({
    isLandscape: false,
    layoutMode: "portrait",
    isLandscapePhone: false,
    isLandscapeTablet: false,
    contentPaddingTop: 56,
    horizontalPadding: 16,
    sidePanelWidth: 300,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 48, bottom: 34, left: 0, right: 0 }),
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => ({
    hapticsEnabled: true,
    selection: jest.fn(),
    impact: jest.fn(),
    notify: jest.fn(),
  }),
}));

jest.mock("../../../hooks/common/useScreenOrientation", () => ({
  useScreenOrientation: () => ({
    lockOrientation: jest.fn(),
    unlockOrientation: jest.fn(),
  }),
}));

jest.mock("../../../hooks/files/useMediaLibrary", () => ({
  useMediaLibrary: () => ({
    saveToDevice: jest.fn(),
    isSaving: false,
  }),
}));

jest.mock("../../../hooks/video/useVideoProcessing", () => ({
  useVideoProcessing: () => ({
    tasks: [],
    isEngineAvailable: true,
    engineCapabilities: null,
    enqueueProcessingTask: jest.fn(() => ({ taskId: "task-1" })),
    enqueueCompatibilityTranscode: jest.fn().mockResolvedValue({ taskId: "task-compat" }),
    checkDiskSpaceForTask: jest.fn().mockResolvedValue(null),
    retryTask: jest.fn(),
    removeTask: jest.fn(),
    clearFinished: jest.fn(),
    cancelTask: jest.fn(),
  }),
}));

jest.mock("../../../hooks/video/useVideoKeyboard", () => ({
  useVideoKeyboard: () => {},
}));

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock("expo-video", () => ({
  createVideoPlayer: jest.fn(() => ({ release: jest.fn() })),
  isPictureInPictureSupported: () => true,
  useVideoPlayer: (_source: unknown, setup?: (instance: typeof mockPlayer) => void) => {
    setup?.(mockPlayer);
    return mockPlayer;
  },
}));

jest.mock("../../../components/video/VideoToolbar", () => ({
  VideoToolbar: () => null,
}));
jest.mock("../../../components/video/VideoControls", () => ({
  VideoControls: () => null,
}));
jest.mock("../../../components/video/VideoProcessingSheet", () => ({
  VideoProcessingSheet: () => null,
}));
jest.mock("../../../components/video/TaskQueueSheet", () => ({
  TaskQueueSheet: () => null,
}));
jest.mock("../../../components/video/VideoInfoTab", () => ({
  VideoInfoTab: () => null,
}));
jest.mock("../../../components/video/VideoTasksTab", () => ({
  VideoTasksTab: () => null,
}));
jest.mock("../../../components/video/VideoPlayerCard", () => {
  const React = require("react");
  return {
    VideoPlayerCard: React.forwardRef((_props: unknown, _ref: unknown) => null),
  };
});

let mockPlayerReady = false;
let mockIsPlaying = false;
let mockCurrentTimeSec = 0;

const mockUseVideoPlayerState = jest.fn();
jest.mock("../../../hooks/video/useVideoPlayerState", () => ({
  useVideoPlayerState: (...args: unknown[]) => mockUseVideoPlayerState(...args),
}));

function setPlayerState(next: { ready?: boolean; playing?: boolean; timeSec?: number }) {
  if (typeof next.ready === "boolean") mockPlayerReady = next.ready;
  if (typeof next.playing === "boolean") mockIsPlaying = next.playing;
  if (typeof next.timeSec === "number") mockCurrentTimeSec = next.timeSec;
}

function buildMockVideoPlayerState() {
  return {
    isPlayerReady: mockPlayerReady,
    isBuffering: false,
    playerStatus: mockPlayerReady ? "readyToPlay" : "loading",
    playerError: null as string | null,
    durationSec: 60,
    currentTimeSec: mockCurrentTimeSec,
    isPlaying: mockIsPlaying,
    playbackRate: 1,
    isMuted: false,
    volume: 1,
    hasSupportedVideoTrack: null as boolean | null,
    availableAudioTracks: [],
    availableSubtitleTracks: [],
    activeAudioTrackId: null,
    activeSubtitleTrackId: null,
    handlePlayPause: jest.fn(),
    handleSeekBy: jest.fn(),
    handleSeekTo: jest.fn(),
    handleCycleRate: jest.fn(),
    handleToggleMute: jest.fn(),
    handleToggleLoop: jest.fn(),
    handleVolumeChange: jest.fn(),
    handleSelectAudioTrack: jest.fn(),
    handleSelectSubtitleTrack: jest.fn(),
    handleRetryPlayback: jest.fn(),
    handleSetRate: jest.fn(),
  };
}

describe("VideoDetailScreen resume playback", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockPlayer.currentTime = 0;
    mockPlayerReady = false;
    mockIsPlaying = false;
    mockCurrentTimeSec = 0;
    mockUseVideoPlayerState.mockImplementation(() => buildMockVideoPlayerState());
    useSettingsStore.setState({
      videoCoreEnabled: true,
      videoResumePlayback: true,
      videoAutoplay: false,
      videoProcessingEnabled: true,
    });
    useFitsStore.setState({
      files: [
        {
          id: "video-1",
          filename: "capture.mp4",
          filepath: "file:///capture.mp4",
          fileSize: 2048,
          importDate: Date.now(),
          frameType: "unknown",
          isFavorite: false,
          tags: [],
          albumIds: [],
          mediaKind: "video",
          sourceType: "video",
          sourceFormat: "mp4",
          durationMs: 12000,
          videoWidth: 1920,
          videoHeight: 1080,
          lastPlaybackPositionMs: 6000,
        },
      ],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("applies resume position only after player is ready", async () => {
    setPlayerState({ ready: false, playing: false, timeSec: 0 });
    const rendered = render(<VideoDetailScreen />);
    expect(mockPlayer.currentTime).toBe(0);

    act(() => {
      setPlayerState({ ready: true });
      rendered.rerender(<VideoDetailScreen />);
    });

    await waitFor(() => {
      expect(mockPlayer.currentTime).toBe(6);
    });
  });

  it("persists lastPlaybackPositionMs periodically while playing (throttled)", async () => {
    setPlayerState({ ready: true, playing: true, timeSec: 10 });
    render(<VideoDetailScreen />);

    const updateFileSpy = jest.spyOn(useFitsStore.getState(), "updateFile");
    updateFileSpy.mockClear();

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    await waitFor(() => {
      const file = useFitsStore.getState().getFileById("video-1");
      expect(file?.lastPlaybackPositionMs).toBe(10000);
    });
    expect(updateFileSpy).toHaveBeenCalledWith("video-1", { lastPlaybackPositionMs: 10000 });

    updateFileSpy.mockClear();
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    // No further updates when time hasn't advanced enough.
    expect(updateFileSpy).not.toHaveBeenCalled();
  });
});
