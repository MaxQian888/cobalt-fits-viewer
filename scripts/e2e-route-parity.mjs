import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LANDSCAPE_SENSITIVE_ROUTES = [
  "(tabs)/index.tsx",
  "(tabs)/gallery.tsx",
  "(tabs)/sessions.tsx",
  "(tabs)/targets.tsx",
  "viewer/[id].tsx",
  "video/[id].tsx",
];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
      continue;
    }
    out.push(full);
  }
  return out;
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

function normalizeSegment(seg) {
  if (/^\[\.\.\..+\]$/.test(seg)) return `splat_${seg.slice(4, -1)}`;
  if (/^\[.+\]$/.test(seg)) return `param_${seg.slice(1, -1)}`;
  return seg.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function routeToFlowName(rel) {
  const route = rel.replace(/\.tsx$/, "");

  if (route === "index") return "root__index.yaml";
  if (route === "[...missing]") return "notfound__splat_missing.yaml";

  if (route.startsWith("(tabs)/")) {
    const rest = route.slice("(tabs)/".length);
    const normalized = rest.split("/").filter(Boolean).map(normalizeSegment).join("__");
    return `tabs__${normalized}.yaml`;
  }

  const normalized = route.split("/").filter(Boolean).map(normalizeSegment).join("__");

  return `${normalized}.yaml`;
}

export function checkE2ERouteParity(root = process.cwd()) {
  const appDir = path.join(root, "src", "app");
  const flowsDir = path.join(root, ".maestro", "flows", "pages");
  const routeFiles = walk(appDir)
    .filter((file) => file.endsWith(".tsx"))
    .filter((file) => !file.includes(`${path.sep}__tests__${path.sep}`))
    .filter((file) => path.basename(file) !== "_layout.tsx")
    .filter((file) => path.basename(file) !== "testUtils.tsx")
    .filter((file) => path.basename(file) !== "CLAUDE.md");

  const expected = new Map();
  for (const file of routeFiles) {
    const rel = toPosix(path.relative(appDir, file));
    expected.set(rel, routeToFlowName(rel));
  }

  const expectedFlowSet = new Set(expected.values());
  const actualFlowFiles = fs.existsSync(flowsDir)
    ? fs.readdirSync(flowsDir).filter((file) => file.endsWith(".yml") || file.endsWith(".yaml"))
    : [];
  const actualFlowSet = new Set(actualFlowFiles);

  const missing = [];
  for (const [route, flow] of expected.entries()) {
    if (!actualFlowSet.has(flow)) {
      missing.push({ route, flow });
    }
  }

  const extra = [];
  for (const flow of actualFlowSet) {
    if (!expectedFlowSet.has(flow)) {
      extra.push(flow);
    }
  }

  const missingLandscapeRouteEntries = LANDSCAPE_SENSITIVE_ROUTES.filter(
    (route) => !expected.has(route),
  );
  const missingLandscapeFlows = [];
  for (const route of LANDSCAPE_SENSITIVE_ROUTES) {
    const flow = expected.get(route);
    if (!flow) continue;
    if (!actualFlowSet.has(flow)) {
      missingLandscapeFlows.push({ route, flow });
    }
  }

  return {
    expectedCount: expected.size,
    missing,
    extra,
    missingLandscapeRouteEntries,
    missingLandscapeFlows,
  };
}

function reportAndExit(result) {
  if (
    result.missing.length > 0 ||
    result.extra.length > 0 ||
    result.missingLandscapeRouteEntries.length > 0 ||
    result.missingLandscapeFlows.length > 0
  ) {
    if (result.missing.length > 0) {
      console.error("Missing page flows:");
      for (const item of result.missing) {
        console.error(`- ${item.route} -> ${item.flow}`);
      }
    }
    if (result.extra.length > 0) {
      console.error("Unexpected flow files:");
      for (const flow of result.extra) {
        console.error(`- ${flow}`);
      }
    }
    if (result.missingLandscapeRouteEntries.length > 0) {
      console.error("Missing landscape-sensitive routes in route map:");
      for (const route of result.missingLandscapeRouteEntries) {
        console.error(`- ${route}`);
      }
    }
    if (result.missingLandscapeFlows.length > 0) {
      console.error("Missing landscape-sensitive page flows:");
      for (const item of result.missingLandscapeFlows) {
        console.error(`- ${item.route} -> ${item.flow}`);
      }
    }
    process.exit(1);
  }

  console.log(
    `OK: ${result.expectedCount}/${result.expectedCount} routes have matching Maestro page flows.`,
  );
}

function isDirectExecution() {
  const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
  return entryPath === path.resolve(fileURLToPath(import.meta.url));
}

if (isDirectExecution()) {
  reportAndExit(checkE2ERouteParity());
}
