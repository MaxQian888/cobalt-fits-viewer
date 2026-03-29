## 1. Coverage Scope

- [x] 1.1 Define the targeted file-management coverage surface and add a repeatable coverage command or script for it
- [x] 1.2 Review the current Files route, `useFileManager`, and `src/components/files` test gaps and map the uncovered behaviors needed to reach the new coverage target

## 2. Unit Test Expansion

- [x] 2.1 Expand `src/app/(tabs)/__tests__/index.test.tsx` to cover the Files screen's missing orchestration branches, including folder-mode rendering, selection actions, import-result handling, and media routing outcomes
- [x] 2.2 Add or update tests under `src/components/files/__tests__/` for Files-screen controls whose conditional rendering or callbacks are required to close high-risk gaps
- [x] 2.3 Add or update `src/hooks/files/__tests__/useFileManager.test.ts` for import, trash, and state-transition paths that are difficult or unreliable to prove from route tests alone

## 3. E2E Regression Coverage

- [x] 3.1 Strengthen `.maestro/flows/pages/tabs__index.yaml` so the Files-tab flow validates seeded data and at least one multi-step file-management interaction beyond basic page load
- [x] 3.2 Update any shared Maestro subflows or journey flows needed to keep Files-tab navigation assertions deterministic and keep `pnpm e2e:parity` passing

## 4. Verification

- [x] 4.1 Run the focused file-management coverage verification and confirm statements, branches, functions, and lines each report at least 90% for the targeted surface
- [x] 4.2 Run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm e2e:parity`
