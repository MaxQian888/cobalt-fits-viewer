import { Paths } from "expo-file-system";

jest.mock("expo-file-system", () => ({
  Paths: {},
}));

import { getFreeDiskBytes } from "../diskSpace";

/** Redefine the `availableDiskSpace` static getter for each scenario. */
function setAvailableDiskSpace(getter: () => number) {
  Object.defineProperty(Paths, "availableDiskSpace", {
    configurable: true,
    get: getter,
  });
}

describe("getFreeDiskBytes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns the numeric value from Paths.availableDiskSpace", async () => {
    setAvailableDiskSpace(() => 1024 * 1024 * 500);

    const result = await getFreeDiskBytes();
    expect(result).toBe(524288000);
  });

  it("returns null when availableDiskSpace is non-finite", async () => {
    setAvailableDiskSpace(() => NaN);

    const result = await getFreeDiskBytes();
    expect(result).toBeNull();
  });

  it("returns null when availableDiskSpace is not a number", async () => {
    setAvailableDiskSpace(() => undefined as unknown as number);

    const result = await getFreeDiskBytes();
    expect(result).toBeNull();
  });

  it("returns null when the getter throws", async () => {
    setAvailableDiskSpace(() => {
      throw new Error("unavailable");
    });

    const result = await getFreeDiskBytes();
    expect(result).toBeNull();
  });

  it("returns 0 when disk reports 0 free bytes", async () => {
    setAvailableDiskSpace(() => 0);

    const result = await getFreeDiskBytes();
    expect(result).toBe(0);
  });
});
