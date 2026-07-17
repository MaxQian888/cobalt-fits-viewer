import { Paths } from "expo-file-system";

/**
 * Available internal-storage space in bytes, or null when unavailable.
 *
 * Uses the modern `Paths.availableDiskSpace` getter. The legacy
 * `FileSystem.getFreeDiskStorageAsync()` is a deprecation stub on SDK 54 that
 * throws at runtime, which previously made this permanently return null (the
 * "Available Disk Space" row never rendered, and other free-space checks
 * silently degraded). Kept async so existing awaiting callers are unaffected.
 */
export async function getFreeDiskBytes(): Promise<number | null> {
  try {
    const bytes = Paths.availableDiskSpace;
    return typeof bytes === "number" && Number.isFinite(bytes) ? bytes : null;
  } catch {
    return null;
  }
}
