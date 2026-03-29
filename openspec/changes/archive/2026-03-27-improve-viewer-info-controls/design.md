## Context

`/viewer/[id]` currently exposes information and controls across multiple UI surfaces:

- Top toolbar (navigation + a small set of actions)
- On-canvas overlays (stats, pixel inspector, zoom controls, compass)
- Control panel (bottom sheet in portrait, side panel in landscape split layout)

This leads to two recurring UX issues:

1. When controls are hidden (clean viewing) or fullscreen is enabled, users lose at-a-glance visibility into the active viewing state (stretch/colormap, HDU/frame, WCS status), and the quickest way to toggle common overlays is to reopen the full control panel.
2. Several on-canvas overlays use fixed offsets that do not consistently account for safe-area insets, so in fullscreen (no top toolbar) they can clip or collide with each other on devices with notches/status bars.

The change introduces a compact "HUD" layer to consolidate the most important state and quick toggles, plus makes the fixed overlays safe-area aware.

## Goals / Non-Goals

**Goals:**

- Provide a compact in-view HUD that is available when controls are hidden and/or in fullscreen, showing the current viewing state (zoom, stretch/colormap, HDU/frame, WCS status).
- Expose quick toggles for the most-used overlays (grid, crosshair, pixel info, minimap) without requiring the full control panel.
- Ensure fixed-corner overlays (HUD, stats, compass) are positioned within safe-area insets in both normal and fullscreen modes.
- Avoid regressions in existing viewer controls and image processing behavior.

**Non-Goals:**

- No redesign of the full control panel structure (accordion sections, histogram UI, etc.).
- No changes to the underlying FITS parsing / processing pipeline.
- No new persistent user settings unless strictly necessary; prefer session-level state for HUD visibility.

## Decisions

### 1. Implement the HUD as a dedicated component rendered inside the canvas layer

- Decision: Create a new `ViewerHUD` component (in `src/components/fits/`) rendered above `FitsCanvas` so it is visible even when the bottom sheet/side panel is hidden.
- Rationale: Keeping the HUD in the canvas layer ensures it works in fullscreen and does not depend on the control panel layout (portrait bottom sheet vs landscape side panel).
- Alternative considered: Extending the bottom-sheet collapsed summary to always remain visible even when controls are "hidden"; rejected because it changes the semantics of "hide controls" and still does not help in fullscreen.

### 2. Keep HUD visibility as viewer state (not a new settings toggle)

- Decision: Add `showHud` (+ `toggleHud`) to `useViewerStore`, defaulting to `true`.
- Rationale: This avoids touching settings persistence/i18n for settings pages while still enabling a user-visible toggle. If the HUD proves valuable long-term, it can be promoted to a persisted setting later.
- Alternative considered: Persisting `defaultShowHud` in `useSettingsStore`; rejected for initial scope (requires settings UI + migration).

### 3. Centralize stretch/colormap label mapping for reuse

- Decision: Extract stretch/colormap label helpers into a shared module (for example `src/lib/viewer/labels.ts`) so the HUD and bottom-sheet summary can both render localized labels consistently.
- Rationale: Today, stretch/colormap i18n key maps live in `ViewerControls.tsx`; reusing those mappings via a shared helper avoids duplication and drift.
- Alternative considered: Importing maps directly from `ViewerControls.tsx`; rejected because it couples unrelated UI components and makes tree-shaking/testing harder.

### 4. Make fixed overlays safe-area aware via a shared "overlay anchor" calculation

- Decision: Compute `overlayInsets` / anchor positions once in the viewer screen (using `useSafeAreaInsets`) and apply them to HUD, stats overlay wrapper, and compass wrapper.
- Rationale: Central calculation prevents each component from inventing its own offset logic and makes collisions easier to reason about (top-left stack, top-right stack, bottom-left stack, bottom-right stack).
- Alternative considered: Moving `useSafeAreaInsets` into each overlay component; rejected because it scatters layout policy and can create inconsistent offsets.

## Risks / Trade-offs

- [Risk] HUD adds visual clutter for users who prefer a clean canvas.
  -> Mitigation: Default HUD to appear only when the control panel is hidden/fullscreen and provide an explicit toggle to disable it.

- [Risk] Additional state subscriptions could increase re-render pressure on the viewer screen.
  -> Mitigation: Use `useShallow` selectors and memoized props; keep `ViewerHUD` memoized and avoid passing large objects.

- [Trade-off] Session-level HUD visibility means the user may need to re-toggle after app restart.
  -> Mitigation: Keep the toggle easily accessible; revisit persistence if feedback indicates it is needed.

## Migration Plan

1. Introduce `ViewerHUD` and integrate it into `src/app/viewer/[id].tsx` behind the `showHud` and `(showControls === false || isFullscreen)` gate.
2. Update overlay wrappers (stats, compass) to use safe-area-aware anchors.
3. Localize stretch/colormap labels in the bottom-sheet collapsed summary using the shared label helpers.
4. Add unit tests for `ViewerHUD` (rendering + toggle wiring) and run `pnpm typecheck && pnpm lint && pnpm test`.

## Open Questions

- Should HUD visibility be persisted as a viewer setting (`defaultShowHud`) once the UX stabilizes?
- Do we want a dedicated toggle for the stats overlay, or should HUD supersede stats entirely in the long run?
- Should astrometry-specific toggles (annotations / coordinate grid / constellations) be in HUD v1, or remain only in the control panel?

