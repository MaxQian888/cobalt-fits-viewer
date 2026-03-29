import {
  createImportGroupResolver,
  type ImportGroupAdapter,
  type ImportGroupMappingPolicy,
} from "../importGrouping";

interface Group {
  id: string;
  name: string;
  parentId: string;
}

function createAdapter(groups: Group[]): ImportGroupAdapter & { created: Group[] } {
  let idCounter = 0;
  const created: Group[] = [];

  return {
    created,
    getChildGroups: (parentId) => groups.filter((g) => g.parentId === parentId),
    createGroup: (name, options) => {
      idCounter++;
      const id = `g_${idCounter}`;
      const group: Group = {
        id,
        name,
        parentId: options?.parentId ?? "root",
      };
      groups.push(group);
      created.push(group);
      return id;
    },
  };
}

describe("createImportGroupResolver", () => {
  it("creates nested groups for a relative directory", () => {
    const groups: Group[] = [];
    const adapter = createAdapter(groups);

    const resolver = createImportGroupResolver(adapter, "root", { maxDepth: 6, maxNewGroups: 50 });
    const result = resolver.resolve("Session1/Lights");

    expect(result.groupId).toBe("g_2");
    expect(groups).toEqual([
      { id: "g_1", name: "Session1", parentId: "root" },
      { id: "g_2", name: "Lights", parentId: "g_1" },
    ]);

    expect(resolver.getState()).toEqual({
      createdGroups: 2,
      cappedByDepth: false,
      cappedByCount: false,
    });
  });

  it("reuses existing groups (case-insensitive) and does not create new ones", () => {
    const groups: Group[] = [{ id: "existing", name: "Session1", parentId: "root" }];
    const adapter = createAdapter(groups);

    const resolver = createImportGroupResolver(adapter, "root");
    const result = resolver.resolve("session1");

    expect(result.groupId).toBe("existing");
    expect(adapter.created.length).toBe(0);
    expect(resolver.getState().createdGroups).toBe(0);
  });

  it("caps depth and flattens deeper paths", () => {
    const groups: Group[] = [];
    const adapter = createAdapter(groups);
    const policy: ImportGroupMappingPolicy = { maxDepth: 1, maxNewGroups: 50 };

    const resolver = createImportGroupResolver(adapter, "root", policy);
    const result = resolver.resolve("a/b/c");

    expect(result.groupId).toBe("g_1");
    expect(groups).toEqual([{ id: "g_1", name: "a", parentId: "root" }]);
    expect(resolver.getState().cappedByDepth).toBe(true);
  });

  it("caps new group creation count and flattens remaining path", () => {
    const groups: Group[] = [];
    const adapter = createAdapter(groups);
    const policy: ImportGroupMappingPolicy = { maxDepth: 6, maxNewGroups: 1 };

    const resolver = createImportGroupResolver(adapter, "root", policy);
    const result = resolver.resolve("a/b");

    expect(result.groupId).toBe("g_1");
    expect(groups).toEqual([{ id: "g_1", name: "a", parentId: "root" }]);
    expect(resolver.getState().cappedByCount).toBe(true);
  });
});
