## 1. E2E Preflight Setup

- [x] 1.1 Add an e2e preflight script under `scripts/` to validate Maestro CLI availability, adb device/emulator readiness, and app package/appId consistency.
- [x] 1.2 Add or update `package.json` scripts so Android e2e entry points run preflight before executing Maestro flows.
- [x] 1.3 Ensure preflight failures return non-zero exit codes with categorized, actionable remediation messages.

## 2. Staged E2E Execution Flow

- [x] 2.1 Define a smoke-stage Maestro suite (or equivalent command contract) that covers critical cross-route user journeys.
- [x] 2.2 Enforce execution order so route-flow parity validation blocks downstream Android smoke/full-suite execution on mismatch.
- [x] 2.3 Keep full Android suite execution wired to deterministic e2e bootstrap expectations (`EXPO_PUBLIC_E2E=1`, bootstrap-ready sentinel).

## 3. Documentation And CI Alignment

- [x] 3.1 Update `docs/testing/e2e-maestro.md` with the new readiness contract, staged run sequence, and troubleshooting matrix.
- [x] 3.2 Align CI e2e command usage with local command contract, including diagnostics output location and failure semantics.
- [x] 3.3 Document minimum local prerequisites (Maestro, adb, emulator/device baseline) as explicit setup steps.

## 4. Verification

- [x] 4.1 Run parity and preflight commands to confirm structural and environment readiness checks behave as expected.
- [ ] 4.2 Run smoke-stage Android e2e flows and record pass/fail evidence.
- [ ] 4.3 Run full Android e2e suite (or CI-equivalent command) and verify end-to-end functional correctness with deterministic seed data.

Blocked note (2026-03-18): `pnpm e2e:parity` passes (`35/35`). An escalated `pnpm e2e:android:preflight` confirmed `maestro 2.3.0` and `adb` at `C:\Users\qwdma\AppData\Local\Android\Sdk\platform-tools\adb.exe` are available, but no adb-ready emulator/device is currently connected. `pnpm e2e:android:smoke`, `pnpm e2e:android`, and `pnpm e2e:android:ci` therefore remain blocked at the preflight gate until a device or AVD is available.