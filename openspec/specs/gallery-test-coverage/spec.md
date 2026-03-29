# gallery-test-coverage Specification

## Purpose
Define the route-level unit, Maestro, and selector contract for the gallery workflow so primary gallery browsing and orchestration branches remain regression-tested.

## Requirements

### Requirement: Gallery route unit tests cover primary screen branches

The codebase SHALL maintain route-level Jest tests for `src/app/(tabs)/gallery.tsx` that cover the gallery screen's primary render branches across the images and albums tabs, including route-owned layout and filtering variants, without depending on deep child-component internals.

#### Scenario: Empty and tab-specific shell branches are covered

- **WHEN** the gallery route is rendered with no display files and users switch between the images and albums tabs
- **THEN** the test suite MUST assert the route-level empty-state and tab-control branches for each tab shell
- **THEN** the test suite MUST verify thumbnail-grid rendering is skipped in empty images branches

#### Scenario: Non-empty branch families and route-owned variants are covered

- **WHEN** the gallery route is rendered with seeded files in grid/list, folder-grouped, timeline, and albums configurations
- **THEN** the test suite MUST assert the correct route branch for each configuration and tab context
- **THEN** the test suite MUST verify route-owned data shaping and layout decisions passed into active child surfaces

### Requirement: Gallery route unit tests cover orchestration actions and guard paths

The codebase SHALL maintain route-level Jest tests for gallery actions coordinated by `GalleryScreen`, including selection-mode transitions, compare guard and success branches, and album/batch action workflows with success and failure handling.

#### Scenario: Compare workflow success and guard paths are covered

- **WHEN** compare is invoked with at least two image-like selections and with fewer than two selections
- **THEN** the test suite MUST assert successful compare navigation and selection cleanup for the success branch
- **THEN** the test suite MUST assert compare navigation does not occur and route-owned failure handling executes for the guard branch

#### Scenario: Selection, album, and batch workflows are covered end to end at route level

- **WHEN** gallery interactions trigger long-press selection entry, add-to-album, batch tag/rename/delete, and album action-sheet flows
- **THEN** the test suite MUST assert route-owned modal/sheet state transitions, callback invocations, and navigation side effects
- **THEN** the test suite MUST verify representative failure and cleanup paths for these orchestration actions

### Requirement: Gallery testing surfaces expose stable selectors

The gallery route and its immediate interaction surfaces MUST expose stable `e2e-` selectors for controls that automated flows cannot target reliably by seeded text alone.

#### Scenario: Icon-only or long-press actions are addressable

- **WHEN** a Maestro flow needs to trigger a gallery-level icon-only action, selection-toolbar control, or long-press interaction surface
- **THEN** that surface MUST expose a stable selector following the existing `e2e-` naming convention
- **THEN** the selector MUST remain independent of localized text labels

### Requirement: Gallery Maestro flows validate seeded browsing workflows

The codebase SHALL maintain Maestro coverage for the gallery page and at least one gallery-originated journey using the seeded E2E dataset, and SHALL keep those flows discoverable through suite and parity wiring.

#### Scenario: Gallery page flow validates shell controls and seeded action surfaces

- **WHEN** the gallery page flow runs in E2E mode
- **THEN** it MUST assert gallery root visibility, images/albums tab controls, seeded file visibility, create/smart/duplicate entry points, and map round-trip behavior
- **THEN** it MUST navigate into and back from album and viewer surfaces through gallery-originated actions

#### Scenario: Gallery-originated journey verifies cross-screen navigation continuity

- **WHEN** the gallery journey flow runs in E2E mode
- **THEN** it MUST navigate from gallery to seeded album and viewer surfaces without relying only on deep links
- **THEN** it MUST verify back navigation returns to the expected gallery tab context

#### Scenario: Gallery E2E flows remain wired into parity and suite execution

- **WHEN** route parity and Maestro suite checks run
- **THEN** gallery page and journey flows MUST remain registered in the expected suite/parity mapping
- **THEN** missing or renamed gallery flow files MUST fail parity validation

### Requirement: Gallery route coverage threshold is enforced

The codebase MUST provide a dedicated coverage verification path for `src/app/(tabs)/gallery.tsx` and MUST fail verification when statements, branches, functions, or lines fall below the required threshold.

#### Scenario: Dedicated gallery coverage gate passes at or above threshold

- **WHEN** the gallery coverage verification command is run and `src/app/(tabs)/gallery.tsx` measures at least 90% statements, branches, functions, and lines
- **THEN** the command MUST exit successfully
- **THEN** the output MUST confirm gallery route coverage passed the threshold

#### Scenario: Dedicated gallery coverage gate fails below threshold with diagnostics

- **WHEN** the gallery coverage verification command is run and any gallery route metric is below 90%
- **THEN** the command MUST fail with a non-zero exit status
- **THEN** the failure output MUST identify the gallery route target and the metric(s) that missed threshold
