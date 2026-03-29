## Context

This repository already includes rich Maestro page and journey flows, an aggregated suite, route-parity checking, and deterministic e2e seed bootstrap under `EXPO_PUBLIC_E2E=1`. The current gap is operational: local Android e2e success still relies on manually validated prerequisites (Maestro CLI, adb visibility, target package/appId consistency, and app readiness), which causes inconsistent results and repeated setup failures.

## Goals / Non-Goals

**Goals:**
- Define a single, repeatable e2e readiness contract that validates environment prerequisites before Android Maestro execution.
- Standardize functional correctness verification stages so teams run parity checks first, then focused smoke journeys, then full suite.
- Provide actionable diagnostics for common setup/runtime failures and align local and CI command behavior.
- Keep existing route-flow and seeded test data model intact while improving reliability of execution.

**Non-Goals:**
- Replacing Maestro with another e2e framework.
- Rewriting existing route and journey flow assertions unless needed to satisfy readiness contract.
- Broadly redesigning app navigation, test IDs, or non-e2e unit/integration coverage gates.

## Decisions

1. Add a dedicated e2e preflight script and command.
   - Decision: Introduce a preflight command that checks required tools and runtime state before launching the Android suite.
   - Rationale: Most current failures are environment-level and should fail fast with explicit remediation.
   - Alternatives considered:
     - Keep checks in documentation only: rejected because failures remain late and non-deterministic.
     - Embed checks directly in every e2e command: rejected due to duplication and harder maintenance.

2. Formalize staged correctness verification.
   - Decision: Treat e2e validation as ordered stages: `e2e:parity` -> focused Android smoke flows -> full Android suite.
   - Rationale: Route/flow parity catches structural drift quickly; smoke confirms runtime interactions early; full suite provides complete confidence.
   - Alternatives considered:
     - Run full suite only: rejected because failure triage is slower and noisier.
     - Keep parity-only validation: rejected because parity cannot prove UI interactions actually work on device.

3. Standardize diagnostics outputs for local and CI.
   - Decision: Produce structured failure outputs (tooling missing, device unavailable, app launch failure, bootstrap timeout) and map each class to a direct remediation hint.
   - Rationale: Speeds up root-cause isolation and reduces repeated manual investigation.
   - Alternatives considered:
     - Raw command passthrough only: rejected because error messages are often too low-level for quick action.

4. Preserve existing test content and enforce configuration consistency.
   - Decision: Keep current `.maestro` flow assets and `src/e2e` seed model, while validating consistency between configured app package/appId and suite invocation.
   - Rationale: Existing coverage is broad; reliability problems are mainly orchestration and setup consistency.
   - Alternatives considered:
     - Regenerate all flows or split suites by feature first: deferred as unnecessary for this scope.

## Risks / Trade-offs

- [Risk] Preflight checks become too strict and block valid edge setups. -> Mitigation: Keep checks focused on mandatory prerequisites and provide bypass guidance only for documented advanced cases.
- [Risk] Additional scripts increase maintenance burden. -> Mitigation: Keep preflight implementation minimal, script-based, and covered by deterministic unit tests where feasible.
- [Risk] App package/appId drift between local and CI remains hidden. -> Mitigation: Add explicit consistency checks and fail with targeted messages.
- [Risk] Smoke subset may miss some regressions. -> Mitigation: Keep smoke as an intermediate gate and require full suite in CI for release confidence.

## Migration Plan

1. Add the preflight script and wire `package.json` e2e commands to call it before Android suite execution.
2. Define and document the smoke journey set from existing `.maestro/flows/journeys/*` files.
3. Update `docs/testing/e2e-maestro.md` to codify prerequisites, staged execution, and remediation matrix.
4. Validate that local and CI command paths both pass the new readiness contract.
5. Roll back by reverting command wiring to direct Maestro execution if an unforeseen blocker appears.

## Open Questions

- Should smoke journeys run as a separate explicit command (`e2e:android:smoke`) or as part of `e2e:android` by default?
- Which minimum Android API level/device profile should be considered the baseline for local reproducibility?
- Do we need JUnit output for smoke runs locally, or only for CI full-suite runs?