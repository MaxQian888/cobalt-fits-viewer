import { renderHook } from "@testing-library/react-native";
import { useSafeKeepAwake } from "../useSafeKeepAwake";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const mockActivate = activateKeepAwakeAsync as jest.MockedFunction<typeof activateKeepAwakeAsync>;
const mockDeactivate = deactivateKeepAwake as jest.MockedFunction<typeof deactivateKeepAwake>;

describe("useSafeKeepAwake", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("activates on mount and deactivates with the same tag on unmount", () => {
    const { unmount } = renderHook(() => useSafeKeepAwake());

    expect(mockActivate).toHaveBeenCalledTimes(1);
    const tag = mockActivate.mock.calls[0][0];

    unmount();

    expect(mockDeactivate).toHaveBeenCalledWith(tag);
  });

  it("swallows activate rejections (activity not available)", async () => {
    mockActivate.mockRejectedValueOnce(new Error("The current activity is no longer available"));

    const { unmount } = renderHook(() => useSafeKeepAwake());
    // Flush the rejected promise; an uncaught rejection would fail the test run.
    await Promise.resolve();
    await Promise.resolve();

    unmount();
  });

  it("swallows deactivate rejections on unmount", async () => {
    mockDeactivate.mockRejectedValueOnce(new Error("no longer available"));

    const { unmount } = renderHook(() => useSafeKeepAwake());
    unmount();
    await Promise.resolve();
    await Promise.resolve();
  });
});
