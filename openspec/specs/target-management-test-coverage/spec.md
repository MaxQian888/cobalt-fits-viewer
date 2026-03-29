# target-management-test-coverage Specification

## Purpose
Define the target-management workflow's unit, Maestro, and coverage-threshold contract so list, detail, and stats route behavior remains explicitly protected against regressions.
## Requirements
### Requirement: Target-management routes SHALL maintain workflow-driven unit coverage

The repository SHALL maintain route-level unit tests for `src/app/(tabs)/targets.tsx`,
`src/app/target/[id].tsx`, and `src/app/target/stats.tsx` that validate user-visible workflow
behavior, including list/detail/stats orchestration and action-result paths, instead of route export
existence checks.

Target-management route unit coverage MUST include:

- List-route behavior for search/filter branches, target actions, and at least one selection or
  batch-action workflow
- Detail-route behavior for missing-target guard and populated target actions
- Stats-route behavior for dashboard rendering and list-route return behavior

#### Scenario: Targets list route covers orchestrated workflows

- **WHEN** the targets list route unit suite runs
- **THEN** it MUST assert deterministic workflow branches for list-state orchestration and action
  callbacks, including at least one batch or selection path

#### Scenario: Target detail and stats routes cover user-facing branches

- **WHEN** the target detail and target stats unit suites run
- **THEN** they MUST assert missing-data guards, populated-state actions, and route transitions that
  users rely on during target management

### Requirement: Target-management Maestro flows SHALL validate usage continuity

The repository SHALL provide deterministic Maestro validation for target-management workflows across
the targets list route, target detail route, target stats route, and target journey flow by using
seeded data and stable selectors.

The target-management E2E contract MUST verify continuity through list-to-detail-to-stats usage and
confirm that critical actions do not break route availability.

#### Scenario: Page-level flows validate deterministic target actions

- **WHEN** target page-level Maestro flows execute in E2E mode
- **THEN** they MUST assert seeded target presence and key route actions for list, detail, and stats
  surfaces

#### Scenario: Journey flow validates cross-route continuity

- **WHEN** the target journey flow executes from the targets tab entry
- **THEN** it MUST move through detail and stats interactions and return to a stable target list
  state without route or selector failures

### Requirement: Target-management coverage verification MUST enforce a 90 percent minimum

The repository MUST provide a dedicated coverage verification command for the scoped
target-management route surface that fails if statements, branches, functions, or lines drop below
90 percent.

The scoped surface MUST be explicit and include at least:

- `src/app/(tabs)/targets.tsx`
- `src/app/target/[id].tsx`
- `src/app/target/stats.tsx`

#### Scenario: Scoped target-management coverage meets threshold

- **WHEN** maintainers run the target-management coverage gate
- **THEN** coverage output MUST confirm at least 90 percent statements, branches, functions, and
  lines for each scoped route file

#### Scenario: Scoped target-management coverage falls below threshold

- **WHEN** any scoped metric drops below 90 percent
- **THEN** the verification command MUST fail with actionable output that identifies the
  under-covered route file and metric

### Requirement: Route-flow parity MUST remain valid after target-management E2E updates

Changes to target-management Maestro flows MUST preserve route-to-flow parity validation so that
target routes remain mapped to maintained page flows.

#### Scenario: Target route-flow mapping remains consistent

- **WHEN** `pnpm e2e:parity` runs after target-management E2E updates
- **THEN** parity validation MUST pass without missing or duplicated target route mappings
