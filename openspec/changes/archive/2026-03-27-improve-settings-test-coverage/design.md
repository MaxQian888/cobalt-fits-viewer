## Context

The settings surface spans the tab entry route (`src/app/(tabs)/settings.tsx`), the settings hub (`src/components/settings/SettingsHubScreen.tsx`), every child settings screen in `src/app/settings/*.tsx`, the processing subsection components in `src/components/settings/processing/*.tsx`, and the related Maestro flows under `.maestro/flows/pages` and `.maestro/flows/journeys`.

The current testing story is uneven:

- `src/components/settings/SettingsHubScreen.tsx` and a few focused screens already have behavior tests.
- Most route tests under `src/app/settings/__tests__/` and `src/app/(tabs)/__tests__/settings.test.tsx` are still placeholder assertions that only check whether an export exists.
- The current settings Maestro coverage proves routes are reachable, but it does not assert important behaviors like search filtering, empty-state handling, nested navigation, or representative settings interactions.
- A targeted coverage run for the existing settings surface (`pnpm jest --runInBand --coverage ...`) currently reports `app/settings` at about 31.83% statement coverage and `components/settings/processing` at about 12.95%, which is far below the requested 90% threshold.

The design needs to improve test depth without redesigning the settings UI or turning the suite into a brittle collection of full-screen snapshots.

## Goals / Non-Goals

**Goals:**

- Raise the bounded settings surface to at least 90% statements, branches, functions, and lines.
- Replace placeholder route tests with render-based, behavior-driven tests for the settings hub, settings child screens, and the settings tab route.
- Expand direct unit coverage for settings subsections, especially processing-related components that currently have very low exercised logic.
- Strengthen Maestro settings flows so they verify search, navigation, and representative stable controls instead of only page reachability.
- Keep the resulting tests maintainable by centralizing repeated mocks and render helpers.

**Non-Goals:**

- No redesign of settings information architecture or visual layout.
- No repo-wide 90% coverage gate; the threshold is scoped to the settings surface only.
- No attempt to cover unstable native integrations end-to-end when a deterministic unit test already validates the behavior.
- No unrelated refactors outside the settings test harnesses and settings-specific verification scripts.

## Decisions

### 1. Use a bounded settings coverage command instead of a repo-wide threshold

- Decision: Introduce a dedicated settings coverage verification command that explicitly scopes `collectCoverageFrom` to the settings tab route, settings screens, shared settings components, and processing subsection components, while excluding barrel-only files that do not represent user-facing behavior.
- Rationale: The repository does not currently enforce high global coverage, and the user asked for a settings-focused target. A bounded command makes the target achievable and honest without creating failures in unrelated product areas.
- Alternative considered: Enforcing a new global Jest threshold; rejected because unrelated low-coverage modules would dominate the result and block this change from landing.

### 2. Centralize repeated settings test mocks behind a shared harness

- Decision: Add shared test utilities for the settings area to provide consistent mocks for router navigation, i18n, safe-area insets, responsive layout, haptics, picker state, and selected Zustand stores.
- Rationale: The current tests duplicate the same mocks across files, which makes behavior coverage expensive to extend and easy to drift. A shared harness keeps individual tests focused on screen behavior.
- Alternative considered: Continue per-file ad hoc mocks; rejected because that would increase duplication and make the larger test expansion harder to maintain.

### 3. Replace route placeholder tests with screen-behavior tests, not snapshots

- Decision: Rewrite each placeholder route test so it renders the real settings screen and asserts at least one meaningful behavior for that route, such as search filtering, opening a picker, toggling a setting, confirming a destructive action, or navigating to a nested screen.
- Rationale: The current export-only tests create a false sense of coverage. Behavior-driven assertions exercise the code paths that actually regress when the settings UI changes.
- Alternative considered: Adding screen-level snapshots; rejected because snapshots would increase noise without validating store updates, alerts, or navigation behavior.

### 4. Cover delegated subsection logic directly where route coverage is too indirect

- Decision: For settings screens that mostly delegate to subsection components, especially `processing.tsx`, keep the route test lightweight and add or expand direct subsection tests in `src/components/settings/processing/__tests__/`.
- Rationale: The processing route itself mostly composes subsection components. The missing coverage sits inside those sections, so direct component tests provide better signal and make the 90% target realistic.
- Alternative considered: Forcing all processing behavior through a single route test; rejected because it would require larger mocks and still leave many branch paths untested.

### 5. Rework Maestro settings coverage around stable flows and reusable subflows

- Decision: Expand `.maestro/flows/pages/settings__index.yaml`, `.maestro/flows/pages/tabs__settings.yaml`, and `.maestro/flows/journeys/settings-navigation.yaml`, and add shared settings subflows where needed for repeated actions like opening the settings hub, filtering categories, and traversing nested settings pages.
- Rationale: The current flows already provide route parity, so the next step is depth, not breadth. Shared subflows keep that extra depth maintainable and reduce flakiness.
- Alternative considered: Adding one large end-to-end flow that touches every possible control; rejected because it would be slower, more brittle, and harder to debug.

## Risks / Trade-offs

- [Risk] A large mock surface could drift away from runtime behavior.
  -> Mitigation: Keep the shared harness minimal, prefer real component rendering over stubbing whole screens, and assert only public behavior such as visible labels, test IDs, and store callbacks.

- [Risk] Chasing 90% could encourage low-value assertions.
  -> Mitigation: Require every rewritten route test to cover a real interaction or state branch, not just additional truthy checks.

- [Risk] Maestro settings flows could become flaky if they mutate seeded state too aggressively.
  -> Mitigation: Prefer deterministic reads and reversible interactions, and keep destructive settings flows on the cancel/confirm boundary unless the seed bootstrap explicitly supports resets.

- [Trade-off] A bounded coverage script excludes some route-wrapper files that do not carry meaningful logic.
  -> Mitigation: Keep the allowlist explicit in the verification command so the scope is transparent and reviewable.

## Migration Plan

1. Define the settings coverage surface and add a dedicated verification command/script for 90% thresholds.
2. Introduce shared settings test utilities and migrate existing settings tests to the shared harness where it reduces duplication.
3. Rewrite placeholder route tests for the settings tab, settings hub entry, and each child settings route with behavior assertions.
4. Expand direct component tests for settings subsections, with priority on processing sections and any other low-coverage settings components.
5. Update Maestro page and journey flows to cover settings search, empty state, category traversal, and stable representative controls.
6. Verify with targeted Jest coverage, `pnpm e2e:parity`, and the settings-focused Maestro flows or the full Android suite when an emulator/device is available.

## Open Questions

- Should the 90% threshold include route wrapper files like `src/app/settings/index.tsx`, or should the scoped coverage target only include files with screen logic?
- For E2E, do we want to validate destructive settings actions only up to the confirmation dialog, or should the seeded test data be made resilient enough to allow full confirmation paths?
- Is it preferable to add a dedicated `pnpm test:settings:coverage` script, or to keep the scoped coverage command inside documentation/tasks only?
