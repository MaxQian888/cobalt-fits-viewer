## ADDED Requirements

### Requirement: Observation-target routes SHALL have behavior-driven unit coverage

The repository SHALL maintain route-level unit tests for `src/app/(tabs)/targets.tsx`,
`src/app/target/[id].tsx`, and `src/app/target/stats.tsx` that render the real screen module and
verify user-visible behavior instead of only proving that an export exists.

At minimum, the route-level target tests MUST cover:

- The targets list route's primary render and orchestration branches, including search or filter
  state, add and scan entry points, and at least one selection or batch-action path
- The target detail route's missing-target guard path plus a populated target path with navigation
  or action-sheet behavior
- The target statistics route's dashboard rendering and back-navigation behavior

#### Scenario: Targets list route validates orchestration branches

- **WHEN** the targets tab route test suite runs
- **THEN** it MUST assert behavior for the route's list-state and callback wiring using
  deterministic mocks or fixtures rather than a truthy export check

#### Scenario: Target detail and stats routes validate user-visible behavior

- **WHEN** the target detail and target statistics route tests run
- **THEN** they MUST verify route-specific interactions or guard branches such as missing data,
  screen actions, and navigation outcomes

### Requirement: Supporting target-management units MUST remain directly testable

The repository MUST maintain focused unit tests for the relevant target-management components or
hooks when route-level coverage cannot reliably prove behavior that lives below the route boundary,
instead of forcing brittle route assertions.

This applies to branch-heavy target surfaces such as list headers, batch-action controls, and
target-edit or group-assignment surfaces when their behavior is needed to close a real coverage
gap for the observation-target workflow.

#### Scenario: Route coverage gap is closed below the route boundary

- **WHEN** maintainers discover target behavior that cannot be exercised deterministically through
  a route harness alone
- **THEN** they MUST add or extend direct component or hook tests for that target-management unit
  while keeping the route tests focused on orchestration

### Requirement: Observation-target Maestro flows SHALL validate seeded workflows

The repository SHALL provide deterministic Maestro coverage for the observation-target workflow
across the targets tab, target detail page, target statistics page, and the target journey flow by
using seeded data or stable selectors instead of fragile timing assumptions.

#### Scenario: Page flows validate list, detail, and stats surfaces

- **WHEN** the target-related Maestro page flows run in E2E mode
- **THEN** they MUST assert seeded observation-target content and exercise the key route actions
  that keep the list, detail, and stats surfaces operable

#### Scenario: Journey flow proves target navigation from the real UI

- **WHEN** the target workflow journey runs after bootstrap
- **THEN** it MUST move through the targets list, target detail, and target statistics surfaces
  from real UI entry points and finish in a stable observation-target state

### Requirement: Observation-target coverage verification MUST enforce a 90 percent minimum

The repository MUST provide a repeatable coverage verification path for the scoped
observation-target route surface that fails if statements, branches, functions, or lines coverage
drop below 90 percent.

The scoped observation-target route surface MUST be explicit and reviewable so maintainers can see
which files are held to the threshold.

#### Scenario: Scoped target coverage passes the threshold

- **WHEN** maintainers run the dedicated observation-target coverage verification
- **THEN** the report MUST confirm at least 90 percent statements, branches, functions, and lines
  for the configured observation-target route surface

#### Scenario: Scoped target coverage falls below the threshold

- **WHEN** the observation-target coverage report drops below 90 percent for any configured metric
- **THEN** the verification MUST fail clearly enough for maintainers to identify the missing target
  coverage before shipping the change
