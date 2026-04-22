# Landscape Adaptation Playbook

## Checklist

Use this checklist for every landscape-sensitive screen or component:

- **Visibility**: Primary action buttons, title, and key summary metrics remain visible.
- **Reachability**: Tap targets are not clipped and remain reachable in one interaction layer.
- **Scrollability**: Main content and side content can both be scrolled without gesture conflicts.
- **Hierarchy**: Dense mode keeps action priority and text hierarchy clear.
- **Safe Area**: Horizontal safe-area insets are applied to immersive pages.
- **Layout Mode**: Branching uses shared `layoutMode` semantics (`portrait`, `landscape-phone`, `landscape-tablet`).

## Inventory of Current Branches

### Route-level hotspots (`src/app/**`)

- **`src/app/(tabs)/index.tsx`**
  - Used an ad-hoc width threshold for top action stacking (`screenWidth < 420`).
- **`src/app/(tabs)/targets.tsx`**
  - Used an ad-hoc width threshold for compact header/filter (`screenWidth < 430`).
- **`src/app/(tabs)/sessions.tsx`**
  - Treated all landscape modes as split pane, causing narrow-width compression.
- **`src/app/viewer/[id].tsx`**
  - Treated all landscape modes as side-panel layout, which can reduce canvas area on phones.
- **`src/app/video/[id].tsx`**
  - Treated all landscape modes as side-panel layout, reducing player/control readability on phones.

### Shared component hotspots (`src/components/**`)

- **`src/components/targets/TargetListHeader.tsx`**
  - Header action group accepted `compact` but did not apply compact typography/spacing to the title block.

## First-Wave Scope and Ownership

Focus modules for this implementation wave:

| Module                                   | Owner files                                               |
| ---------------------------------------- | --------------------------------------------------------- |
| Files route and shared file controls     | `src/app/(tabs)/index.tsx`, `src/components/files/**`     |
| Targets route and header/filter controls | `src/app/(tabs)/targets.tsx`, `src/components/targets/**` |
| Sessions route container                 | `src/app/(tabs)/sessions.tsx`                             |
| Viewer route container                   | `src/app/viewer/[id].tsx`, `src/components/fits/**`       |
| Video route container                    | `src/app/video/[id].tsx`, `src/components/video/**`       |

## Intentional Exceptions

- **`landscape-phone`** does not force split-pane side panels in viewer/video/sessions.
  - **Reason**: Preserve readable primary content and avoid touch target compression.
- **`landscape-tablet`** keeps split-pane behavior with `sidePanelWidth`.
  - **Reason**: Wide layouts can safely support simultaneous primary and secondary panels.
