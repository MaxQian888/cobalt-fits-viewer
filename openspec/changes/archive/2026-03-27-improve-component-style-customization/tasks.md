## 1. Baseline & Runtime Variable Contract

- [x] 1.1 Identify the full set of CSS variables that can be overridden in custom theme mode (including derived tokens such as `--muted`, `--border`, shadows, and `--field-*`)
- [x] 1.2 Define a minimal “baseline reset” variable map (light/dark) that guarantees mode switching and Reset Style cannot leave stale overrides
- [x] 1.3 Add/adjust theme helper(s) in `src/lib/theme/` to produce baseline variables + mode-specific variables in a single reusable path

## 2. Settings Store Runtime Sync

- [x] 2.1 Update `syncThemeToRuntime(...)` to apply `--opacity-disabled` for both light/dark themes with platform-safe types (number on native, unitless string on web)
- [x] 2.2 Apply the baseline reset variables on every theme sync before applying preset/accent/custom overrides (fix custom → preset residue)
- [x] 2.3 Add preview-only theme sync entry points (apply preview vars without persisting, and rollback to persisted state) for Appearance Live Preview

## 3. Appearance Screen UX

- [x] 3.1 Extend the "Theme Preview" card to include disabled-state examples (at least a disabled Button and a disabled Switch/Input)
- [x] 3.2 Add an optional “Live Preview” toggle in the custom theme editor and wire it to the preview-only sync path with debounce
- [x] 3.3 Ensure leaving the Appearance screen, cancelling, or disabling Live Preview rolls back runtime variables to the persisted theme

## 4. Automated Tests

- [x] 4.1 Add unit tests covering `--opacity-disabled` application on native vs web (mock `Platform.OS`, assert `Uniwind.updateCSSVariables` payloads)
- [x] 4.2 Add regression test for mode switching/reset clearing stale custom overrides (baseline map is applied and overrides do not persist)
- [x] 4.3 Add tests for Live Preview rollback semantics (preview updates runtime without persisting; rollback restores persisted variables)

## 5. Verification

- [x] 5.1 Run `pnpm typecheck`
- [x] 5.2 Run `pnpm lint`
- [x] 5.3 Run `pnpm test` (or a targeted subset covering theme/store/appearance)
