# Phase V · December 15, 2026

**PRIVATE DEMO READY** · [Release decision](LAUNCH_GATE.md) · [Founder checklist](FOUNDER_ACTIONS.md)

Scope frozen at a useful short break and safe admission. Base b4da65e. The strongest reason to switch from a class chat is finding a real available seat before the next lecture. Familiar profiles, requests and chat alone offer little advantage. A solo suggestion helps explain the product but a timer can substitute for it. Until students actually meet faster, superiority and habit remain unproven.

|360 × 780 Chrome|Before|After|
|---|---|---|
|Entry|![Old login](before5-login.png)|![Try a break](after5-login.png)|
|Home|![Old home](before5-dashboard.png)|![Compact home](after5-dashboard.png)|

## Ranked abandonment risks

These are reviewer judgments using local synthetic screens and flows. No student interviews were conducted.

|Rank and surface|Friction|Decision or next test|
|---|---|---|
|1 Entry|Broad social promise asks for trust too early|One tap at 15, 30 or 60 minutes before login, five minutes reserved for walking|
|2 Now|An empty break can feel like product failure|Keep solo path and measure staffed windows|
|3 Home|Large greeting pushes useful controls away|Shorter header lifts timetable|
|4 Joining|Disclosure before acceptance undermines trust|Protected venue and distance until confirmed|
|5 Creation|Free text can reveal venue|Audience warning and instant admission disclosure|
|6 Registration|A form precedes any payoff|Same trial available before signup|
|7 Profile|Completion percentage pressures disclosure|Removed meter|
|8 Recovery|16px link difficult to hit|Retested at 44px|
|9 Navigation|Spoken names diverged from visible actions|Corrected accessible names|
|10 Timetable|Manual entry feels costly and device changes lose data|Test one deadline first, private weekly entry later|
|11 Activity discovery|Several filters compete on a narrow screen|Test whether students find instant-only unaided|
|12 Leaving|A stale confirmation can suggest a held place|Recheck direct link after leave, verify mobile resume|
|13 People|Low supply makes cards repetitive|Use opt-in and reversible skip, measure successful contacts|
|14 Connections|A pending request lacks a useful deadline|Compare waiting against instant sessions|
|15 Messaging|Polling feels slow during a short break|Measure time to reply before adding infrastructure|
|16 Alerts|Clearing clutter may hide an important update|Test read versus clear and recovery via My plans|
|17 Settings|Low contrast makes preferences hard to scan|Corrected contrast, check every theme physically|
|18 Safety|Block controls cannot promise staff response|Require independent staffed escalation|
|19 Errors|Interrupted loading resembles no supply|Exercise disconnected feed and retry on mobile data|
|20 Onboarding|Admission denial may feel permanent|Test whether an unapproved person understands next steps|

Use a timetable gap between lectures, a cancelled class or lunch as the recurring trigger. Before campus and before lab, check the real deadline and walking allowance. Exams and topic help need dependable hosts. Project teammates and small group organization can use existing connections and hosted plans. Defer streaks, recurring community software, algorithmic feeds and [Sync](CIRCL_SYNC_EVALUATION.md). More motion would compete with the next action.

## Verification boundary

- c3e1977 changed API privacy and quotas. [Roster](../../artifacts/api-server/integration/activity-roster.test.mjs) and [campus](../../artifacts/api-server/integration/campus.test.mjs) scenarios cover direct requests. Campus avatars suppressed and nonempty photo updates denied. Connection attempts including passes capped at 15, messages 90 and hosting 12 per account per 15 minutes. A 16th attempt returned 429 while profile access continued. Test both immediate join and approval because instant joining still reveals venue.
- b098060 binds staged web and auth origins to database host. [Negative unit cases](../../artifacts/api-server/src/tests/staging.test.ts) cannot verify a deployed image. d4fee8d provides [load results](PERFORMANCE_BENCHMARKS.md) and offline matching.
- 5a1f227 and 0099bac changed entry, diary, mobile layout and accessibility. Loaded login to suggestion took one automated tap in 97 and 103 ms on separate runs. No cold-load or human speed conclusion. Local diary keeps up to 300 rows per account, UTC day and five-second timing buckets capped at an hour. Erase on shared devices.
- Workspace build and typecheck, 16 unit tests across seven files, five local integration scenarios, two synthetic campus configurations and Chrome journeys exercised. Browser checks include invitation restoration, unavailable feed, requests, alert clearing, block/unblock, opt-out, feedback erasure and cancellation. Chrome route runs at 390 and 1366 pixels supplemented a 360px touch scan.
- axe-core 4.14.1 injected in a test-only reduced-motion Chrome context found issues across all ten initial states including landmarks, heading order, labels and contrast. Final scans reported zero violations on login, signup, dashboard, activities, discovery, matches, conversations, alerts, profile and settings. First eight Tab stops on login, dashboard and settings sampled. Doubling root text kept document width at 360px there. This does not certify dialogs, screen readers, dark palettes or physical keyboards.
