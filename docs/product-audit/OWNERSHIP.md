# Aditya’s engineering walkthrough

Trace one action at a time. Run with disposable data. Before changing code, predict the HTTP result and affected rows. Afterward explain any discrepancy from memory. The file references below use web for artifacts/circl/src and api for artifacts/api-server/src.

| # | Read | Explain or demonstrate |
|---|---|---|
|1|web/App.tsx|Follow a protected route from session initialization.|
|2|web/components/auth-provider.tsx|Switch identities and explain clearing query state.|
|3|web/pages/dashboard.tsx|Distinguish public feed from personal schedule.|
|4|web/components/timetable.tsx|Trace per-device storage and skip exceptions.|
|5|web/lib/windows.ts|Merge touching intervals by extending a running endpoint.|
|6|web/components/break-finder.tsx|Reconstruct the query key, cutoff and reserve.|
|7|web/pages/happening-now.tsx|Compare request and immediate joining.|
|8|lib/api-client-react/src/custom-fetch.ts|Locate header injection and HTTP failure parsing.|
|9|lib/api-spec/openapi.yaml|Change a field in the source contract before regeneration.|
|10|api/index.ts|Distinguish startup, polling cleanup and drain behavior.|
|11|api/app.ts|Follow the network limiter through the proxy boundary.|
|12|api/middlewares/auth.ts|Trace signature, issuer, audience, admission and account lookup.|
|13|api/lib/campus.ts|Explain operator-controlled metadata and expiry.|
|14|lib/db/src/schema/activities.ts|Draw the unique guest pair and time index.|
|15|api/routes/activities.ts|Find the advisory lock, transaction and seat count.|
|16|api/lib/release-seats.ts|Explain direct and third-party block behavior.|
|17|api/routes/cases.ts|Reconstruct appeal transitions and restricted actions.|
|18|api/routes/users.ts|Describe what an export excludes and how deletion begins.|
|19|scripts/timefit-burst.mjs|Separate reset, HTTP rejection and retry success.|
|20|Dockerfile|List build inputs versus server secrets and identify the running artifact.|

## Practice without a code assistant

1. Draw the browser → GET /api/activities → limiter → JWT → SQL → result path. Add a 25-minute window, run the browser suite and show why the old clock label would fail for 25 minutes.
2. Add a weekly class across a DST transition. Skip an occurrence. Write a failing timezone fixture, change one line and reproduce the fix in both zones using scripts/windows.test.mjs.
3. In the local campus fixture launch two instant bookings with different hosts. Predict the result and repeat after cancellation. Explain how a plan lock alone could admit both.
4. Create a local restriction, retry the original moderator’s appeal decision and explain the 403. Explain why deleting a reporter must preserve the case.
5. Plot successful and failed latency separately. Explain why fewer HTTP errors can coincide with worse raw success. Reproduce the 64-worker run on an isolated host.
6. Diagnose a hypothetical 503 by checking readiness, startup configuration, schema, connection pool and identity availability in order. Never log tokens. Describe a rollback before attempting deployment.

## Interview challenges

**Why use independently keyed locks?** A seat belongs to one plan while a student's time spans many plans. Plan row locks serialize capacity changes. Transaction-scoped advisory locks serialize commitments across hosts. Every writer must participate. A normalized reservation ledger with a PostgreSQL range exclusion constraint would enforce the invariant more broadly at the cost of migration complexity.

**Why a second statement after acquiring the advisory lock?** Under READ COMMITTED it sees the prior committed interval. A check executed before waiting can be stale.

**Why can a private calendar still create a conflict?** The server never receives the local timetable. Another device and pending approvals may bypass local warnings. Only server commitments have hard coordination guarantees.

**What is the algorithmic cost?** For C entries and a 16-occurrence horizon, sort up to 16C intervals then scan linearly. SQL costs depend on time-range selectivity and correlated membership checks. See TIMEFIT_ENGINE.md.

**Why can a blocked student infer a change?** Public capacity and eligibility may change even if the response contains no name. Generic failures reduce disclosure but do not guarantee anonymity.

**What happens if a booking response is lost?** Read current membership before retrying. Existing accepted bookings are recognized. Creation still lacks a general idempotency key. Never retry arbitrary writes automatically.

**Why no service worker?** Device planner data is already local. Protected pages, changing membership, logout and deployment freshness make authenticated response caching risky. Revisit a static shell only after testing origin separation and version updates.

**What should you claim?** Explain the requirements you set, fixtures you can reproduce and trade-offs you understand. AI assisted implementation, testing and writing. Avoid claiming sole authorship or adoption. See TECHNICAL_INTERVIEW_GUIDE.md for the existing architecture diagrams and additional questions.

## Three-minute demonstration

- 0–30 s. “Class starts soon. What can I finish?” Tap 15 minutes before sign-in and explain the walking reserve.
- 30–75 s. Switch to an admitted fictional account. Set a deadline and compare a short plan with one ending too late. Show the device timetable.
- 75–135 s. Open a reviewed plan, show the hidden venue, request a seat and approve in another browser. Refresh the participant, show the alert, venue and leave action.
- 135–180 s. Demonstrate block and private feedback erasure. Close with the local benchmark, the unresolved hosted test and the group-chat comparison still to run.

## Ten-minute engineering talk

Use the README diagrams. Minutes 0–2 trace auth, campus claims and browser trust. Minutes 2–4 derive windows from local intervals and explain end-time and conflict checks. Minutes 4–6 race the last seat and trace the transaction through notification insertion. Minutes 6–8 demonstrate blocking and explain cached JWT risk, lost responses and worker restarts. Minutes 8–10 compare benchmark distributions, the rejected Sync experiment and the evidence needed for launch.

Before presenting, work independently on a disposable branch. Predict each outcome, write a failing test, make the smallest change and show passing evidence.

- [ ] Change the solo walking reserve and test a too-short break and a boundary ending exactly before class.
- [ ] Trace [campus approval](../../artifacts/api-server/src/lib/campus.ts), add a changed-address fixture and prove expiry denial.
- [ ] Add a third racing requester, predict the roster and reconcile alerts after a repeated join.
- [ ] Trace a diary export through [device storage](../../artifacts/circl/src/components/outcomes.tsx), test another account and erase the fixture.
- [ ] Explain the staged image marker and demonstrate failure with mismatched dummy refs. Reproduce both local load and matching tables and explain their limits.

Resume wording after reproducing the work

- Built a React and PostgreSQL campus planner combining private timetable gaps with capacity-aware activity discovery and transactional seat allocation.
- Tested 30 synthetic participants across two local runs totaling 3,726 API calls, with p95 latency below 62 ms in each run and reconciled booking alerts.
