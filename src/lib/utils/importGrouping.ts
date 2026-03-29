import { sanitizeFilename } from "./fileManager";

export interface ImportGroupAdapter {
  getChildGroups: (parentId?: string) => Array<{ id: string; name: string }>;
  createGroup: (
    name: string,
    options?: { parentId?: string; color?: string; description?: string; icon?: string },
  ) => string;
}

export interface ImportGroupMappingPolicy {
  /**
   * Maximum number of path segments to represent as nested groups.
   * Segments beyond this depth are flattened into the deepest representable group.
   */
  maxDepth: number;
  /**
   * Maximum number of NEW groups this resolver is allowed to create.
   * Once exceeded, missing groups are flattened into the closest available parent.
   */
  maxNewGroups: number;
}

export interface ImportGroupMappingState {
  createdGroups: number;
  cappedByDepth: boolean;
  cappedByCount: boolean;
}

export const DEFAULT_IMPORT_GROUP_MAPPING_POLICY: ImportGroupMappingPolicy = {
  maxDepth: 6,
  maxNewGroups: 200,
};

function splitRelativeDir(relativeDir: string): string[] {
  return relativeDir
    .replace(/\\/g, "/")
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeGroupSegment(segment: string): string {
  // Directory names should already be "safe", but sanitize to avoid odd characters.
  const trimmed = segment.trim();
  const safe = sanitizeFilename(trimmed, "Folder");
  return safe.length > 80 ? safe.slice(0, 80).trim() : safe;
}

function findChildGroupIdByName(
  adapter: ImportGroupAdapter,
  parentId: string,
  name: string,
): string | null {
  const expected = name.trim().toLowerCase();
  if (!expected) return null;
  const children = adapter.getChildGroups(parentId);
  for (const child of children) {
    if (child.name.trim().toLowerCase() === expected) {
      return child.id;
    }
  }
  return null;
}

export interface ImportGroupResolver {
  resolve: (relativeDir?: string) => { groupId: string };
  getState: () => ImportGroupMappingState;
}

/**
 * Creates a deterministic resolver that maps a file's relativeDir ("a/b/c") into nested File Groups.
 * The resolver is stateful so that it can enforce maxNewGroups across a whole import batch.
 */
export function createImportGroupResolver(
  adapter: ImportGroupAdapter,
  rootGroupId: string,
  policy: ImportGroupMappingPolicy = DEFAULT_IMPORT_GROUP_MAPPING_POLICY,
): ImportGroupResolver {
  let createdGroups = 0;
  let cappedByDepth = false;
  let cappedByCount = false;

  // Cache resolved (parentId + normalizedName) -> groupId to avoid repeated scanning.
  const cache = new Map<string, string>();

  const resolve = (relativeDir?: string): { groupId: string } => {
    const dir = String(relativeDir ?? "").trim();
    if (!dir) return { groupId: rootGroupId };

    const segments = splitRelativeDir(dir);
    if (segments.length === 0) return { groupId: rootGroupId };

    const maxDepth = Math.max(1, Math.round(policy.maxDepth));
    const cappedSegments = segments.slice(0, maxDepth);
    if (segments.length > maxDepth) cappedByDepth = true;

    let currentParentId = rootGroupId;

    for (const rawSegment of cappedSegments) {
      const name = normalizeGroupSegment(rawSegment);
      if (!name) continue;

      const cacheKey = `${currentParentId}::${name.toLowerCase()}`;
      const cached = cache.get(cacheKey);
      if (cached) {
        currentParentId = cached;
        continue;
      }

      const existing = findChildGroupIdByName(adapter, currentParentId, name);
      if (existing) {
        cache.set(cacheKey, existing);
        currentParentId = existing;
        continue;
      }

      if (createdGroups >= policy.maxNewGroups) {
        cappedByCount = true;
        break;
      }

      const createdId = adapter.createGroup(name, { parentId: currentParentId });
      createdGroups++;
      cache.set(cacheKey, createdId);
      currentParentId = createdId;
    }

    return { groupId: currentParentId };
  };

  const getState = (): ImportGroupMappingState => ({
    createdGroups,
    cappedByDepth,
    cappedByCount,
  });

  return { resolve, getState };
}
