# Circl launch review · 14 December 2026

**Hold public launch. Allow supervised demos with synthetic identities.** Even a perfect demo cannot tell us whether a host answers while the student still has time to attend. That is the main product risk. The first operational risks are identity, safety response and the untested hosted data lifecycle.

This is a fresh review of 2f1c9b9 and the changes accompanying this report, by the same coding assistant. It covers the prior audit set, recent commits, mobile client, API, contracts, database, purge tooling, integration harness and release instructions. Depth was concentrated on student journeys and data boundaries. This is neither third-party assurance nor a line-by-line certification. Earlier scores, screenshots and release claims are historical.

## Why would a student switch?

[WhatsApp already provides group event reminders](https://about.fb.com/news/2026/01/whatsapp-group-chats-member-tags-text-stickers-event-reminders/). Students can coordinate there without rebuilding a network. Circl adds value when someone outside an existing group can find an available, trustworthy plan that finishes before class. The combination of duration, a confirmed schedule, a travel reserve and capacity control is useful. There is no evidence yet that a suitable plan will exist or get approved in time.

The weakest demo is scrolling through Discover, chat, stats, color themes and a timer. A profile completion percentage rewards disclosure even when filling in a section or uploading a photo does nothing to secure a place. Shared tags explain a suggestion but cannot predict compatibility. Freeze badge, theme and ranking work. Lead with one concrete task, such as finding a 20-minute feedback exchange before a lab. Count a completed exchange separately from an application, approval or timer tap.

## Ten remaining weaknesses and ten highest-value opportunities

Ranked by potential harm and loss of student value. The checks in the last column are proposed acceptance criteria.

| # | Remaining weakness and evidence | Improvement and check |
|---|---|---|
| 1 | A school name comes from editable metadata. Public plans expose venue details across the signed-in audience. Directory opt-out still permits basic profile lookup by ID. | Introduce verified cohorts and audience controls. Require two separate test schools to remain isolated across search, invites, profiles and plan details. Show precise venues only to eligible guests. |
| 2 | Reports store the reporter ID. Submission alone offers no staffed response, resolution or appeal. | Assign a safety owner, restrict access and define retention. Rehearse a synthetic report through triage, action, notification and appeal with an audit trail. |
| 3 | Blocking separates a host and guest. Two guests can still attend a third person's plan. Hidden names do not prevent an encounter. | Define a confidential shared-plan policy with student safety staff. Test existing and subsequent bookings in both directions with three accounts. Offer safe withdrawal without identifying the blocker. |
| 4 | Local signed tokens and a purge fixture cannot establish hosted account recovery, avatar access, database grants or deletion delivery. | Use isolated staging with actual provider settings. Verify email confirmation, recovery, password reconfirmation, storage isolation, purge retries and restore from backup before admitting real identities. |
| 5 | A short break can expire while a request is pending. The user cannot infer response time from open capacity. | Pilot a staffed drop-in session with a host availability window and request expiry. Measure minutes to decision and attendance before the deadline, including unanswered requests. |
| 6 | A quiet campus supplies neither hosts nor classmates. Three solo prompts plus self-reported completion have no demonstrated repeat value. | Recruit one recurring course group. Compare a week using existing chat and a timer with a week using Circl, alternating order across groups. Ask what was accomplished and measure voluntary return the next week. |
| 7 | The public feed stops at 200, people at 30 per page and alerts at 100. Break Finder filters a partial feed. A manual reserve cannot account for class times or actual walking routes. | Query eligible intervals server-side with stable pagination. Let students enter an exact deadline. Test a fitting plan past row 200, a class overlap and a midnight boundary. |
| 8 | Activity alerts carry text without an immutable plan destination. A title may occur twice. Distance sorting requires coordinates the ordinary creation form does not supply. | Link alerts to an authorized plan ID with a clear unavailable state. Prefer campus venue names over expanding location collection. Test two same-title sessions and a cancelled invitation. |
| 9 | Polling, per-process quotas, shared network limits and sequential cancellation notices lack load evidence. A busy campus gateway could still affect many users. | Exercise representative class changes on isolated infrastructure. Measure p95, database waits, 429s and delivery failures. Introduce shared limits and queued, idempotent notification delivery if needed. |
| 10 | Chromium widths and simulated touch cannot establish real phone usability. Dashboard actions compete with schedule, profile prompts and navigation. | Observe first-time students on small iPhones and Android with the keyboard open, large text and screen readers. Require unassisted join, withdrawal, reporting and block. Remove prompts that interrupt these tasks. |

## Evidence and changes

The baseline passed its existing checks. Adding a two-seat plan, deleting one guest, blocking the other and exercising a legacy pass produced the following results in isolated PostgreSQL. The same assertions now run in artifacts/api-server/integration/campus.test.mjs.

| Observation | Baseline | Revised |
|---|---|---|
| Status after deletion | full | open |
| Roster size after deletion | 2 | 1 |
| Occupied seats after block | 2 | 0 |
| Pass records shown to recipient | 1 | 0 |
| Reverse connection request | HTTP 409 | HTTP 201 |

- Upcoming reservations now release in the account or block transaction. Host deletion cancels future plans and sends an actor-free notice unless muted. Deletion also clears inaccessible unread counts. A stale chat fails on read and send. Unblocking does not restore a seat.
- Directory listing requires consent. Nonfriends see reduced fields on unlisted profiles. Skip is reversible during the visit. Report copy discloses identity handling. No response time is promised.
- Deletion requires a recent signed password authentication entry within five minutes, following the [Supabase JWT claim structure](https://supabase.com/docs/guides/auth/jwt-fields). Missing and stale evidence failed locally. Verify the actual provider flow before rollout. Requests have separate authenticated quotas and a bounded signing key fetch.
- The app waits for an explicit distance request and sorts locally. A direct invitation loads its own detail even with an empty feed. Personal plans have a separate query. A 40-minute plan starting in 15 minutes fits one hour and disappears with a ten-minute reserve.
- Migration 003 on a clone of the failing fixture reopened the plan with zero remaining reservations and zero opted-in users. A second run updated zero rows. The legacy host cleanup matched zero rows in that fixture. Existing users need to enable Discover in Settings. Back up before migration because it deletes obsolete reservations. No production data or deployment was involved.

## Reproduction and boundaries

Run pnpm build and pnpm --filter @workspace/api-server test. With a disposable local PostgreSQL DATABASE_URL ending in _test, Chrome, and placeholder web credentials, run CIRCL_BROWSER=1 bash scripts/integration.sh. Review the scripts before use. The browser suite deliberately interrupts the feed for one test.

- Workspace build and typecheck passed with bundler warnings. The dependency audit reported zero known advisories in the checked dependency set. That check says nothing about application authorization.
- 14 unit tests and three integration scenarios passed. These include concurrent seat approvals, private rosters, connection states, chat pagination, muted and cleared notifications, deletion and purge rollback. The three scenarios contain multiple assertions and share a small fixture.
- Chrome covered ten routes at 390 and 1366 pixels plus narrow interaction flows. Separate 360-pixel touch emulation with reduced motion showed no horizontal overflow on Discover, Settings or Home and accepted the travel toggle. The invitation test stubs an empty list and uses real local detail and join endpoints. No real student behavior was observed.

## Launch scorecard

Each dimension receives 0 for absent evidence, 1 for partial implementation or a major gap, 2 for a repeatable local journey, 3 for a realistic supervised pilot and 4 for sustained field evidence. Equal weights are a review convention. A critical safety gap blocks launch regardless of total.

| Dimension | Points out of 4 | Basis |
|---|---:|---|
| Time-fit utility | 2 | Window and reserve checked locally |
| Group coordination | 2 | Concurrent approvals and release verified |
| Social interaction | 2 | Requests, chat and blocking exercised |
| Mobile usability | 2 | Narrow browser flows only |
| Privacy and identity | 1 | Consent improved, campus unverified |
| Safety operations | 1 | Report intake only |
| Differentiation | 1 | Plausible advantage, no comparative outcomes |
| Repeat student value | 0 | No observed cohort return data |
| Capacity and resilience | 1 | Bounds exist, load unknown |
| Hosted release readiness | 1 | Local rehearsal only |

**13/40 for launch evidence.** This is not a retention rate or a conversion of the earlier feature average. Resolve rows 1–4 before a real student pilot. Before broader release, show that students repeatedly finish useful plans on time more often than with their existing tools, and publish the sample size, unanswered requests, withdrawals and safety incidents alongside successes.
