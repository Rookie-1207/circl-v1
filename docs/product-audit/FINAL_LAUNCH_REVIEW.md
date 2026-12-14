# Phase III verdict · PRIVATE DEMO READY

Public release and student pilot remain on hold. The original 13/40 measured evidence. Using the same scale, 0 absent, 1 partial, 2 repeatable local journey, 3 supervised pilot and 4 sustained field evidence, the revised result is **15/40**.

| Dimension | Before → now | Evidence and remaining gate |
|---|---|---|
| Time fit | 2 → 2 | Exact boundary and row 202 passed. No campus timetable trial. |
| Coordination | 2 → 2 | Approval capacity and withdrawal checked. Live hosts and automatic expiry missing. |
| Social | 2 → 2 | Blocked peers, requests and chat checked locally. |
| Mobile | 2 → 2 | Browser widths and touch, no physical user observation. |
| Identity | 1 → 2 | Two synthetic deployments denied foreign cohorts. No hosted provisioning exercise. |
| Safety | 1 → 2 | Local report, priority, restriction, appeal and reinstatement. No staff assigned. |
| Differentiation | 1 → 1 | [Product thesis](PRODUCT_THESIS.md) awaits comparison. |
| Repeat value | 0 → 0 | [Diary](RETENTION_AND_ANALYTICS.md) has no participant data. |
| Capacity | 1 → 1 | [Burst test](PERFORMANCE_BENCHMARKS.md) failed half the 1,000-request load twice. |
| Hosted readiness | 1 → 1 | Local backup restored and migrations 003–006 ran. Provider and storage unknown. |

## Reproduction

Workspace build including typecheck passed. Vitest ran 15 tests across six files. The isolated PostgreSQL harness passed three broad scenarios including concurrent approvals, lifecycle, cases and purge. The Chrome harness exercised the ten-route width matrix, invitation restoration, solo flow, break selection, creation, cancellation, social and privacy interactions. Extra 360-pixel checks exercised diary consent, marking, erasure and empty case UI. [Before and after](UX_TRANSFORMATION.md). No formal accessibility certification.

Run pnpm build with synthetic web configuration, pnpm --filter @workspace/api-server test and CIRCL_BROWSER=1 bash scripts/integration.sh with an isolated local DATABASE_URL. Run PGPORT set to a disposable PostgreSQL server with bash scripts/campus-boundary.sh after building. Fixtures remain for inspection.

## Hold points

Read [identity](CAMPUS_IDENTITY_ARCHITECTURE.md), [safety](SAFETY_AND_MODERATION.md), [scheduling](TIMEFIT_ENGINE.md) and [staging](STAGING_VERIFICATION.md) before any trial. No live credentials, university affiliation, safety coverage, enrollment, verified retention or public rollout is established. The [pilot](CAMPUS_PILOT_PLAN.md) is a protocol only. The [innovation comparison](INNOVATION_RESEARCH.md) and [engineering defense](TECHNICAL_INTERVIEW_GUIDE.md) separate hypotheses from tested behavior.
