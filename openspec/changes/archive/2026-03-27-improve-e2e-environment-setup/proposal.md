## Why

The repository already has route-parity checks and Maestro flows, but end-to-end validation still depends on manual environment setup that is easy to misconfigure. We need a repeatable e2e environment contract so local and CI runs can reliably validate core user flows and catch functional regressions.

## What Changes

- Add a standardized e2e environment readiness workflow that validates prerequisites before running Maestro suites (CLI availability, Android device/emulator reachability, app package targeting, and e2e bootstrap signal).
- Define deterministic execution stages for functional correctness checks: route-flow parity validation, smoke journey execution, and full Android suite execution.
- Add explicit failure diagnostics and remediation guidance so common setup failures are reported with actionable messages instead of opaque runtime errors.
- Align local and CI expectations for e2e environment variables and command entry points.

## Capabilities

### New Capabilities
- `e2e-environment-readiness`: Standardize and enforce preflight setup plus functional e2e verification stages for Android Maestro execution.

### Modified Capabilities
- None.

## Impact

- `package.json` e2e-related scripts and new helper scripts under `scripts/`.
- `docs/testing/e2e-maestro.md` and related testing documentation.
- `.maestro/` flows or suite wiring where functional smoke set and preflight integration are required.
- CI workflow hooks that execute Android e2e commands (if present in this repository).