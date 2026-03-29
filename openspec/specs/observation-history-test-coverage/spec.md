# observation-history-test-coverage Specification

## Purpose

Define deterministic unit and E2E coverage expectations for the observation-history workflow on
target detail, including a scoped 90% coverage gate for observation-history-owned modules.

## Requirements

### Requirement: Observation-history timeline MUST have behavior-driven unit coverage

The repository MUST include deterministic unit tests for
`src/components/targets/ObservationTimeline.tsx` that validate observation-history behavior for
grouping, aggregation, ordering, and empty-state handling.

At minimum, the unit suite MUST cover:

- empty input rendering behavior
- day/week/month grouping output
- unknown or invalid date handling
- exposure and filter aggregation summaries
- reverse-chronological ordering of grouped timeline entries

#### Scenario: ObservationTimeline branch families are covered

- **WHEN** maintainers run the observation-history timeline unit tests
- **THEN** the suite MUST assert the grouping and aggregation branches with deterministic fixtures
  instead of only snapshot or export checks

### Requirement: Target-detail route tests SHALL verify observation-history wiring

The repository SHALL maintain behavior-focused route tests for `src/app/target/[id].tsx` that
verify observation-history rendering and integration paths from real route state and seeded
file-target relationships.

#### Scenario: Target detail route renders observation-history surface

- **WHEN** the target detail route tests run with populated target files
- **THEN** the suite MUST assert that observation-history content is rendered through route wiring
  and remains stable after key target-detail interactions

### Requirement: Observation-history E2E flow MUST be deterministic

The repository MUST provide deterministic Maestro checks for observation-history usage in the target
workflow by asserting timeline-related behavior from seeded data and stable selectors.

#### Scenario: Target page flow validates observation-history usage

- **WHEN** maintainers run the target-detail Maestro page flow in E2E mode
- **THEN** the flow MUST verify observation-history visibility and at least one workflow interaction
  that confirms timeline behavior remains available after user actions

#### Scenario: Target workflow journey preserves observation-history stability

- **WHEN** the target journey flow executes list-to-detail workflow steps
- **THEN** it MUST finish with the observation-history section still reachable and stable on the
  target detail surface

### Requirement: Observation-history scoped coverage MUST enforce 90 percent minimum

The repository MUST expose a repeatable scoped coverage verification path for the
observation-history-owned modules, and the verification MUST fail if statements, branches,
functions, or lines drop below 90 percent.

#### Scenario: Observation-history scoped coverage passes

- **WHEN** maintainers run the dedicated observation-history coverage verification command
- **THEN** the report MUST confirm >=90 percent statements, branches, functions, and lines for the
  configured scope

#### Scenario: Observation-history scoped coverage fails below threshold

- **WHEN** any observation-history scoped coverage metric falls below 90 percent
- **THEN** the verification MUST fail clearly enough for maintainers to identify the missing
  coverage before shipping
