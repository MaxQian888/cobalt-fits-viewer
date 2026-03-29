## ADDED Requirements

### Requirement: Gallery route unit tests cover primary screen branches
The codebase SHALL maintain route-level Jest tests for `src/app/(tabs)/gallery.tsx` that cover the gallery screen's primary render branches on both the images and albums tabs without depending on full child-component rendering.

#### Scenario: Empty images state is covered
- **WHEN** the gallery route is rendered with no display files while the images tab is active
- **THEN** the test suite MUST assert the route's empty-state branch and the tab controls
- **THEN** the test suite MUST verify thumbnail-grid rendering is skipped for that branch

#### Scenario: Non-empty branch families are covered
- **WHEN** the gallery route is rendered with seeded files in default grid or list, folder-grouped, timeline, and albums configurations
- **THEN** the test suite MUST assert the correct route-level branch is chosen for each configuration
- **THEN** the test suite MUST verify the route passes the expected grouped, filtered, or tab-specific data into the active child surface

### Requirement: Gallery route unit tests cover orchestration actions and guard paths
The codebase SHALL maintain route-level Jest tests for the gallery actions coordinated by `GalleryScreen`, including selection workflows, navigation triggers, and album or batch action state changes.

#### Scenario: Compare happy path is covered
- **WHEN** selection mode contains at least two image-like files and the compare action is invoked
- **THEN** the test suite MUST assert navigation to the compare route with the selected image IDs
- **THEN** the test suite MUST assert selection mode exits after the navigation branch runs

#### Scenario: Compare guard path is covered
- **WHEN** the compare action is invoked with fewer than two image-like selections
- **THEN** the test suite MUST assert compare navigation does not occur
- **THEN** the test suite MUST assert the route exercises its failure and cleanup path

#### Scenario: Album and batch actions are covered
- **WHEN** gallery header actions or album actions trigger map, report, add-to-album, rename, edit-notes, statistics, export, merge, delete, or batch rename and delete flows
- **THEN** the test suite MUST assert the corresponding modal or sheet state, callback invocation, navigation, or side effect owned by the route

### Requirement: Gallery testing surfaces expose stable selectors
The gallery route and its immediate interaction surfaces MUST expose stable `e2e-` selectors for controls that automated flows cannot target reliably by seeded text alone.

#### Scenario: Icon-only or long-press actions are addressable
- **WHEN** a Maestro flow needs to trigger a gallery-level icon-only action, selection-toolbar control, or long-press interaction surface
- **THEN** that surface MUST expose a stable selector following the existing `e2e-` naming convention
- **THEN** the selector MUST remain independent of localized text labels

### Requirement: Gallery Maestro flows validate seeded browsing workflows
The codebase SHALL maintain Maestro coverage for the gallery page and at least one gallery-centered journey using the seeded E2E dataset.

#### Scenario: Gallery page flow validates the screen shell and seeded content
- **WHEN** the gallery page flow runs in E2E mode
- **THEN** it MUST assert the gallery screen root, the images and albums tab controls, seeded file visibility, the create-album entry point, and the map round-trip

#### Scenario: Gallery journey uses gallery-originated navigation
- **WHEN** the gallery-centered journey flow runs in E2E mode
- **THEN** it MUST navigate from the gallery UI to a seeded album or media item instead of relying only on direct deep links
- **THEN** it MUST verify back navigation returns to the expected gallery or tab screen

### Requirement: Gallery route coverage threshold is enforced
The codebase MUST provide a dedicated coverage verification path for `src/app/(tabs)/gallery.tsx` and MUST fail that verification when the gallery route falls below the required threshold.

#### Scenario: Gallery coverage gate passes at or above the target
- **WHEN** the gallery coverage verification command is run and `src/app/(tabs)/gallery.tsx` measures at least 90% statements, branches, functions, and lines
- **THEN** the verification command MUST exit successfully

#### Scenario: Gallery coverage gate fails below the target
- **WHEN** the gallery coverage verification command is run and any coverage metric for `src/app/(tabs)/gallery.tsx` is below 90%
- **THEN** the verification command MUST fail with a non-zero exit status
- **THEN** the failure output MUST identify the gallery route as the target that missed the threshold
