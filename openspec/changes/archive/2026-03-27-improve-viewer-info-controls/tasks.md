## 1. State And Shared Labels

- [x] 1.1 Add `showHud` state + `toggleHud()` action to `src/stores/viewer/useViewerStore.ts` (default `true`)
- [x] 1.2 Add shared localized label helpers for stretch/colormap (for example `src/lib/viewer/labels.ts`)
- [x] 1.3 Add any missing i18n strings for HUD/menu labels and WCS status (update `src/i18n/locales/en.ts` and `src/i18n/locales/zh.ts`)

## 2. HUD Component

- [x] 2.1 Create `src/components/fits/ViewerHUD.tsx` (safe-area aware overlay that renders zoom/stretch/colormap/HDU/frame/WCS status + quick toggles)
- [x] 2.2 Add unit tests for `ViewerHUD` rendering and toggle wiring in `src/components/fits/__tests__/ViewerHUD.test.tsx`

## 3. Viewer Integration And Overlay Anchors

- [x] 3.1 Wire `ViewerHUD` into `src/app/viewer/[id].tsx` behind `showHud && (isFullscreen || !showControls)`
- [x] 3.2 Derive and pass HUD state: zoom percent, localized stretch/colormap labels, HDU/frame labels, and WCS status based on calibration source precedence
- [x] 3.3 Add a toolbar/menu entry to toggle HUD visibility (update `src/components/fits/ViewerToolbar.tsx`)
- [x] 3.4 Make fixed-corner overlays (stats and compass wrappers) respect safe-area top inset in fullscreen

## 4. Collapsed Control Summary Polish

- [x] 4.1 Update `src/components/fits/ViewerBottomSheet.tsx` collapsed summary to display localized stretch/colormap labels (reuse shared label helpers)
- [x] 4.2 Verify the collapsed summary remains readable on small screens and with long object names (truncate/ellipsis as needed)

## 5. Verification

- [x] 5.1 Run `pnpm typecheck`
- [x] 5.2 Run `pnpm lint`
- [x] 5.3 Run `pnpm test`
