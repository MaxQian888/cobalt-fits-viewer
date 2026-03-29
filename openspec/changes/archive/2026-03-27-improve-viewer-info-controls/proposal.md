## Why

The viewer's key information and controls are currently split across multiple UI surfaces (top toolbar, stats overlay, pixel inspector, zoom controls, bottom sheet/side panel). When users hide controls for a clean view or enter fullscreen, it becomes hard to see (and quickly change) the current viewing state (stretch/colormap/levels, HDU/frame, WCS availability), and some overlays can clip/overlap because they are not consistently safe-area aware.

## What Changes

- Add a compact in-view HUD that surfaces the current viewing state (zoom, stretch/colormap, HDU/frame, WCS source/status, cursor value when available) and provides quick toggles for common overlays without opening the full control panel.
- Make "on-canvas" overlays (stats, compass, pixel inspector, zoom label) consistently safe-area aware and coordinate their placement so they do not collide with the top toolbar, bottom sheet, or system insets.
- Improve the bottom sheet collapsed mini toolbar to show localized stretch/colormap labels and include key context (HDU/frame, WCS status) at-a-glance.

## Capabilities

### New Capabilities

- `viewer-hud`: A safe-area aware, compact heads-up display inside the viewer that shows current viewing state and exposes quick overlay toggles in both normal and fullscreen modes.

### Modified Capabilities

- (none)

## Impact

- UI routes/components: `src/app/viewer/[id].tsx`, `src/components/fits/*` (likely adding a new HUD component and adjusting existing overlay components).
- State: `src/stores/viewer/useViewerStore.ts` (HUD visibility and/or quick-toggle state as needed).
- Localization: new `viewer.*`/`settings.*` strings for HUD labels/status.
- Tests: add/update Jest tests for HUD rendering and toggle behavior (and any affected viewer components).
