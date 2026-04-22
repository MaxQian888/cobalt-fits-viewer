# App Routing Architecture

## 1. Identity

- **What it is:** File-based routing system built on Expo Router, organizing the application's navigation into tab screens, detail stacks, and modal flows.
- **Purpose:** Provides intuitive navigation across the application's 30+ screens while maintaining deep-linking support via the `cobalt://` scheme.

## 2. Core Components

### Root Layout

- `src/app/_layout.tsx` — Root layout wrapping the entire app with global providers (GestureHandlerRootView, HeroUINativeProvider, FontProvider, AutoSolveProvider, AutoBackupProvider, AnimatedSplashScreen, OnboardingGate).
- `src/app/index.tsx` — Entry point that redirects to `/(tabs)`.
- `src/app/[...missing].tsx` — 404 fallback screen.

### Tab Navigator

- `src/app/(tabs)/_layout.tsx` — Tab navigator with 5 tabs:
  - **Files** (`index.tsx`) — FITS file manager
  - **Gallery** (`gallery.tsx`) — Image browser and albums
  - **Targets** (`targets.tsx`) — Observation targets
  - **Sessions** (`sessions.tsx`) — Observation sessions
  - **Settings** (`settings.tsx`) — Settings hub

### Detail Stack Screens

| Route                     | Screen                       | Purpose               |
| ------------------------- | ---------------------------- | --------------------- |
| `/viewer/[id]`            | `viewer/[id].tsx`            | FITS image viewer     |
| `/header/[id]`            | `header/[id].tsx`            | FITS header inspector |
| `/editor/[id]`            | `editor/[id].tsx`            | Image editor          |
| `/album/[id]`             | `album/[id].tsx`             | Album detail          |
| `/target/[id]`            | `target/[id].tsx`            | Target detail         |
| `/session/[id]`           | `session/[id].tsx`           | Session detail        |
| `/video/[id]`             | `video/[id].tsx`             | Video player          |
| `/astrometry/result/[id]` | `astrometry/result/[id].tsx` | Astrometry result     |

### Feature Screens

| Route               | Screen                 | Purpose                      |
| ------------------- | ---------------------- | ---------------------------- |
| `/stacking`         | `stacking/index.tsx`   | Image stacking               |
| `/compose`          | `compose/index.tsx`    | RGB compose (basic)          |
| `/compose/advanced` | `compose/advanced.tsx` | RGB compose (advanced)       |
| `/convert`          | `convert/index.tsx`    | Single-file format converter |
| `/convert/batch`    | `convert/batch.tsx`    | Batch format converter       |
| `/compare`          | `compare/index.tsx`    | Image comparison             |
| `/map`              | `map/index.tsx`        | Map view                     |
| `/backup`           | `backup/index.tsx`     | Backup management            |
| `/astrometry`       | `astrometry/index.tsx` | Astrometry job list          |

### Settings Stack

- `src/app/settings/_layout.tsx` — Stack navigator for settings sub-screens.
- Sub-screens: viewer, gallery, appearance, observation, processing, storage, licenses, about.

## 3. Execution Flow

### Startup Flow

```
index.tsx (redirect)
  -> _layout.tsx (providers + onboarding gate)
    -> (tabs)/_layout.tsx (tab navigator)
      -> (tabs)/index.tsx (Files tab)
```

### Deep Linking

- Scheme: `cobalt://`
- Example: `cobalt://viewer/{id}` opens the FITS viewer directly.
- Configured in `app.json` via `expo-router` plugin.

### Navigation Patterns

- **Tab switching:** `Tabs.Screen` components in `(tabs)/_layout.tsx`.
- **Stack push:** `router.push("/viewer/file-id")` from any screen.
- **Modal presentation:** Some screens use `presentation: "modal"` in Stack options.
- **Back navigation:** `router.back()` or hardware back button.

## 4. Design Rationale

- **File-based routing:** Reduces boilerplate by deriving routes from file system layout.
- **Nested layouts:** Separate concerns — providers at root, tabs for main navigation, stacks for detail flows.
- **Dynamic segments:** `[id]` routes enable per-entity detail screens without explicit route registration.
- **E2E compatibility:** Every route file has a corresponding Maestro flow in `.maestro/flows/pages/`.

## 5. Source of Truth

- **Root layout:** `src/app/_layout.tsx`
- **Tab layout:** `src/app/(tabs)/_layout.tsx`
- **Settings layout:** `src/app/settings/_layout.tsx`
- **Astrometry layout:** `src/app/astrometry/_layout.tsx`
- **Route list:** `src/app/CLAUDE.md`

## See Also

- [Infrastructure Architecture](infrastructure-architecture.md) — State management and provider patterns
- [How to Add a New Screen](../how-to/add-new-screen.md) — Step-by-step route creation guide
