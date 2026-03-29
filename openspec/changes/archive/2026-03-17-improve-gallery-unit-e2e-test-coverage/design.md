## Context

The repository already has a gallery-focused unit test suite, Maestro page flow, and a dedicated coverage gate. However, the gallery route has become a dense orchestration surface (tab switching, selection workflows, album operations, batch actions, and map/viewer navigation), so the highest regression risk is now incomplete workflow coverage rather than missing basic tests.  
This change strengthens the existing testing contract so day-to-day feature updates can preserve route behavior and keep gallery coverage at or above 90% across all metrics.

## Goals / Non-Goals

**Goals:**
- Keep gallery route unit tests aligned with real orchestration behavior in `src/app/(tabs)/gallery.tsx`.
- Ensure Maestro coverage validates gallery-originated browsing journeys, not only direct deep-link checks.
- Preserve a dedicated gallery coverage gate that enforces 90%+ statements/branches/functions/lines with actionable failure output.
- Keep route-to-flow parity and docs synchronized for stable local/CI execution.

**Non-Goals:**
- Redesign gallery product behavior or state architecture.
- Introduce new runtime dependencies outside the existing Jest/Maestro toolchain.
- Raise repository-wide coverage thresholds or fix unrelated failing suites.

## Decisions

### Decision 1: Keep a route-level harness with thin child doubles for unit coverage
Use a route-focused test harness that mocks heavy child surfaces while preserving real route orchestration logic.

Rationale:
- Maximizes branch coverage for gallery orchestration paths with stable runtime.
- Reduces flakiness from deep rendering of unrelated child internals.

Alternatives considered:
- Full integration rendering of all gallery children in each test: rejected due to fragility and high maintenance cost.

### Decision 2: Split E2E validation into page flow and gallery-originated journey flow
Maintain one page-level flow for gallery shell/actions and one journey-level flow that starts in gallery and traverses album/viewer/map with back navigation assertions.

Rationale:
- Separates smoke-like route validation from end-user workflow validation.
- Improves failure localization compared with one monolithic E2E script.

Alternatives considered:
- Single large gallery E2E flow: rejected because debugging cost grows quickly and failed steps hide root causes.

### Decision 3: Keep a dedicated gallery coverage gate script instead of global thresholds
Continue using `scripts/check-gallery-coverage.mjs` to run scoped Jest coverage for `src/app/(tabs)/gallery.tsx` and enforce the 90% threshold on all four metrics.

Rationale:
- Prevents unrelated repository coverage noise from masking gallery quality.
- Provides deterministic pass/fail criteria for this capability.

Alternatives considered:
- Rely only on global `pnpm test:coverage`: rejected because it is slower and less diagnostic for gallery-specific regressions.

### Decision 4: Treat selector and parity consistency as part of the testing contract
When gallery flows depend on icon-only or tab controls, enforce stable `e2e-` selectors and keep `.maestro` flow registration aligned with route parity checks.

Rationale:
- Avoids brittle E2E steps tied to localized text.
- Keeps gallery flows discoverable and consistently executed in suites.

Alternatives considered:
- Text-driven only selectors and ad hoc suite inclusion: rejected due to localization drift and hidden test gaps.

## Risks / Trade-offs

- [Risk] Route harness mocks may diverge from real child behavior over time. -> Mitigation: keep assertions focused on route-owned state transitions, callbacks, and navigation contracts.
- [Risk] Maestro flows can be environment-sensitive on local machines. -> Mitigation: keep `e2e:parity` as a fast structural gate and run full `e2e:android` where Maestro is available.
- [Risk] 90% threshold can encourage metric chasing over meaningful scenarios. -> Mitigation: require scenario-driven assertions around user workflows, not only synthetic branch toggles.
- [Risk] Selector renames can silently break flows. -> Mitigation: update selectors and flow files in the same change and validate via parity script.

## Migration Plan

1. Expand or refine gallery route unit tests to cover missing orchestration and guard-path behavior.
2. Update gallery Maestro page/journey flows to assert seeded usage paths and back-navigation expectations.
3. Validate with `pnpm test:gallery:coverage` and `pnpm e2e:parity`; run `pnpm e2e:android` when local Maestro is available.
4. Refresh E2E testing docs for any flow/selector contract updates.
5. Rollback strategy: revert test-flow-doc updates together; no runtime data migration is required.

## Open Questions

- Should `pnpm e2e:android:ci` be required for this change in CI by default, or remain optional when local Maestro tooling is absent?
- Do we need an explicit checklist for future gallery feature PRs to guarantee they update both unit and journey coverage when adding new actions?
