# Phase IV · PRIVATE DEMO READY

[Previous screen](after-now.png) · [Current screen](phase4-now.png) · [Measurements](PERFORMANCE_BENCHMARKS.md) · [Ownership exercises](OWNERSHIP.md)

### 15 December 2026 follow-up

[Instant alternatives](instant-options.png) · [Approval screen](approval-required.png). Both captures use 360-pixel Chrome touch emulation. The approval response was simulated. A real provider test remains mandatory.

- b91a2d6 checks both parties at activity and connection approval. An independently issued local token for the same subject remained restricted and the requests succeeded only after reinstatement. Staff and personal case pages now show 25 rows at a time, sorted by priority, last update and ID. Refresh before reconciling a changing queue.
- 3c4969b commits the transition from pending to expired and the associated eligible alert in one PostgreSQL statement. Cancelled requests have a separate status. An alert opens a 30-minute instant-only search. A student can adjust the window, remove the filter or work alone. Muted, blocked and deleted accounts are excluded from expiry notices. No notices are generated for starts older than 24 hours. Durable request state remains until deletion of the plan or user. Existing requests deleted by older versions cannot be reconstructed.
- 9fb3268 checks profile access before mounting protected routes and offers a recheck and sign-out after denial. The client is a presentation layer. API authorization remains authoritative.
- 2c5a2b6 fixes a locally reproduced process exit on a disconnected idle PostgreSQL client. Pool acquisition is bounded to three seconds and statement execution to ten. An isolated loopback connection test verifies 503 readiness during interruption, 200 liveness, recovery in the same process and graceful termination. It does not establish write recovery, failover or backup durability.

The build and 15 unit tests passed. Chrome exercised ten routes at each of two widths, simulated denial and recovery, interrupted search and the instant-only toggle. After the pool fix the five integration scenarios passed on a fresh local database, including two worker startups and an independent connection interruption. The new demo also reached Join now in a 360-pixel smoke test. No additional load run was performed after the pool change. The posted burst measurements are historical. Field evidence remains 15/40.

### Engineering

Verified locally on disposable data. The workspace typecheck and builds passed, including 15 Vitest tests, three PostgreSQL integration scenarios, two isolated campus fixtures, three timetable tests under each of two timezones and the Chrome journey suite. The package audit found no known advisories. CI now targets the feature branch. Local execution does not attest to hosted CI.

- fc39100 keeps sanctions when a reporter is purged, redacts conflicted reviewer details, requires a different appeal decider and exports a student's profile, hosted activities, bookings and sent messages after recent password authentication. Migration rehearsal through 008 preserved a restricted case after deleting its reporter.
- 65a337f adds explicit host opt-in for instant joining. Each plan is open, full or cancelled. An accepted join can fill the plan. Withdrawal can reopen it. Pending → accepted or rejected is host-controlled. Withdrawn rows are removed. Cancellation closes admission. After start, decisions close and the minute sweep marks unanswered requests expired or cancelled. Confirmed bookings do not need a host heartbeat.
- The plan lock protects seats. Student advisory locks serialize hosting, instant acceptance and host approvals across plans. New activities default to 30 minutes. Unknown legacy durations use a 30-minute conflict estimate. Exact ends may touch. Two concurrent attempts on different plans yielded 201 and 409. A repeat preserved the seat and cancellation released the interval. The overlap query can still race out-of-band SQL.
- 6d647ac and 03a50e7 separate authentication pressure from student usage, add graceful draining, schema checks, cleanup and one randomized transport retry for TimeFit. The browser test interrupts a read. Raw bursts remain unreliable. Review both successful and failed latency before judging capacity.

### Student experience

12b33df turns the immediate free window into a private timetable decision. Add a class, exam or personal block, choose weekly repetition, skip once or add a replacement. The local calendar merges overlapping busy periods, limits search and solo tasks, and warns on direct hosting or joining. A 16-week expansion bounds local work. Device time changes can shift wall-clock meaning. Only the cutoff and optional category reach search. A student sharing a browser should erase personal entries. No claim of encrypted device storage.

The Chrome walkthrough covered ten signed-in routes at 390 and 1366 pixels. A separate 360-pixel reduced-motion run opened the timetable with the keyboard, saved a weekly class, reloaded, shortened a one-hour search to the next class and skipped one date. At 125% text the tested Home width remained 360 pixels. Automated time from navigation to the short-break empty state was 1.0 s and to a matching plan after scripted entry was 2.02 s. A person reading and entering data will take longer. No evidence establishes a human 60-second target.

Estimated actions below start on signed-in Home. A filled form counts as one action. These are design walkthroughs, not human timing results. Return intent is unmeasured for every row.

| Situation | Actions and initial decision | Value and remaining friction |
|---|---|---|
|15 minutes|1 preset, then 2–3 solo taps|A short task is possible. Timer alone is familiar.|
|Free hour|1 preset, open result, join|Instant plans save a message. Approval plans still require waiting.|
|Lunch|Select break and coffee, browse or host|Coffee is an imperfect food proxy. Existing chat may win.|
|Coding partner|Projects, interval, open plan|No skill guarantee. A known course group may be faster.|
|New student|Discover, profile, connect|Needs approved campus access and populated profiles.|
|No friends|1 interval or open timetable|Private use works without contacts.|
|Solo study|Expand Solo, choose prompt and time|Smallest repeatable action. No group dependency.|
|Recurring study group|Create and repeat manually|Unsupported as a series. Existing calendar invites win.|
|Cancelled lecture|Timetable, skip date, preset|A changed interval becomes searchable without sharing class names.|
|Poor connection|One search with one transport retry|No cold offline launch. Existing solo fallback can still help.|
|Unanswered request|My plans, open, withdraw|Expiry notice opens a 30-minute instant search. No early host-response estimate.|
|Unsafe encounter|Open plan, leave, profile, block or report|Several steps. Real escalation requires operators.|

### Product judgment and innovation

[When2meet](https://www.when2meet.com/index.php) supports date surveys and [Partiful](https://help.partiful.com/en-us/articles/15525521-how-do-i-get-approved-or-get-off-the-waitlist-for-an-event) describes host-managed guest approval. The useful difference to test is a student's personal opening after a real schedule disruption. It requires no publishing of available times.

| Candidate and hypothesis | Density and complexity | Safety and test |
|---|---|---|
|Cancelled lecture recovery, selected|One person, bounded recurrence and exceptions. Likely useful if changes are common.|Keep titles local. Compare time to a usable replacement with a calendar plus chat.|
|Two-sided tutoring exchange|Many overlapping helpers required. Explicit skill edges and consent precede weighted matching. Queue starvation and stale offers are costly.|Do not deploy before safeguarding. Measure reciprocal acceptances and fulfilled questions.|
|Accessible room-change handoff|One trusted departmental source, high verification effort. A simple confirmed diff may outperform chat forwards.|Wrong rooms cause harm. Measure corrections and late arrivals.|
|Short lab handover checklist|One course, low technical cost. May duplicate a shared note.|Avoid equipment access details. Test reduced missed setup steps.|
|Quiet partner with exit agreement|Needs simultaneous nearby peers and reliable moderation. A rule-based opt-in window would suffice.|Avoid revealing solo whereabouts. Test comfort and voluntary repeat.|

Keep immediate discovery, private planning and deterministic explanations together. Defer recurring communities, matching graphs, waitlist promotion, image extraction and install prompts. No calendar permissions or university systems are accessed. A daily timetable loop is plausible and remains unproven. Keep optional diary outcomes separate from verified attendance.

### Founder and portfolio case

Target commuters and students with gaps between labs. A group chat wins when everyone already knows one another. Test the advantage of finding an available place outside that group. At one student the planner and solo task work alone. At five, one trusted host can arrange a critique. At twenty, center one shared break. Start near thirty consenting adults only after gates close. At fifty test two hosts and no-shows. At 100 expand only where repeat attendance and moderator coverage hold. Before 1,000 require gateway and pool evidence, independent safety coverage and recovery drills. Keep each new campus on separate data and trust boundaries. Cost drivers are database, mail, storage, support and staffed review. Consider departmental funding only after measured value. No endorsements or revenue assumptions.

The project owner specified the student problem and constraints. AI assisted engineering, tests and documentation over the existing React, Express, Drizzle, PostgreSQL and Supabase stack. The progression was a capped feed, interval queries, then schedule-aware planning and serialized coordination. Defensible resume bullets follow.

- Implemented a timetable-aware React planner with weekly exceptions and tested interval boundaries in Kolkata and New York.
- Serialized cross-plan bookings using PostgreSQL row and transaction-scoped advisory locks and reproduced a competing join race.
- Measured transport resets separately from API rejections and exercised 4,000 mixed operations across two isolated runs.

### Evidence and remaining work

Historical score **15/40 → 15/40**. Time fit, coordination, social, mobile, identity and safety each remain 2. Differentiation, capacity and hosted release each remain 1. Repeat value remains 0. No field evidence was added.

| Unfinished work and reason | Exact next action and owner | Pilot gate |
|---|---|---|
|No isolated provider credentials or approved hosting budget|Operator follows STAGING_VERIFICATION.md for mail, recovery, session revocation, data access, grants, storage and deletion. Verify actual signing mode.|Yes|
|Approval and safety staffing unassigned|Operator verifies eligibility, names independent reviewers and supplies an external escalation channel. Test sanctions across logins, appeals, retention, subject deletion and account recreation.|Yes|
|Protected data and abuse containment remain unproven|Engineer checks direct grants, private venue exposure, rate limits for unsolicited invitations and messages, metadata minimization, account export bounds and full deletion with real storage.|Yes|
|Connection resets, short tests and incomplete failure injection|Engineer instruments gateway admission, database waits, notification receipt and queues. Rehearse provider outage, database restart, graceful drain and rollback under sustained cohort traffic.|Yes for cohort reliability. Thousand-user scaling gates expansion.|
|Physical usability unknown|Researcher runs keyboard, screen reader and physical Android/iOS checks plus unassisted tasks in CAMPUS_PILOT_PLAN.md with synthetic accounts first.|Yes|
|Weekly exceptions only, no imports, enrollment sync or reminder service|Engineer validates a local calendar import preview and timezone rules if participants request it. Avoid automatic extraction.|No|
|Expiry and outage fixtures now pass locally|Operator repeats lifecycle rehearsal on isolated hosting, verifies data retention and reconciles notification delivery.|Yes for hosted rehearsal|
|No automatic alternatives, waitlist, independent outbox, recurring communities, PWA or mutual tutoring|Use existing TimeFit rerun and in-app transactional alerts. Research demand, offline privacy and density before expanding.|No|
|No real outcome data|After gates close, collect consented, separate self-reports and observed outcomes. No students recruited.|Blocks campus launch|
