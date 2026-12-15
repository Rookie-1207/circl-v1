# Preservation map

Baseline design/circl-worlds 768f369. Work isolated on feature/circl-intersection. See TEST_RESULTS for evidence and limits.

|Route or component|Service|Presentation and migration|Regression|
|---|---|---|---|
|/login /signup /forgot-password /reset-password AuthGate|Supabase, users|Editorial entry, unchanged admission|Synthetic gate, hosted pending|
|/ and /dashboard|dashboard, activities, signals|Intentions first, agenda and solo tools retained. Migration 009|Search, booking cutoff, solo|
|/discover /profile/:id|users, connections, reports, blocks|Opt-in people, profile actions|Skip, connect, block|
|/happening-now including mine, plan and create|activities and roster|Plans, capacity and sheets|Race, leave, cancellation|
|/matches|connections|Circle requests and contacts|Accept and withdraw|
|/conversations /conversations/:id|conversations, messages|Inbox and chat|Consent, pagination|
|/notifications|notifications|Alerts and preferences|Read and clear|
|/profile /settings Cases|users, cases, reports, preferences|Profile, appearance, safety and account lifecycle|Export, appeals and deletion fixtures|
|Layout, timetable, BreakFinder, solo, outcomes|local settings, activities|Five destinations, private calendar and diary|Persistence and erasure|
|/studio/*, fallback|local only|Legacy synthetic studies retained on baseline branch, replace scene previews with material studio|Review manually|

## Inventory notes

The root redirects to Dashboard. Signup and login share a component. Profile detail and Chat are parameterized. Creation, roster, cancellation, plans, filters, timetable, solo tasks, outcomes, reporting and case review are nested states. Unknown protected routes use NotFound. The historical synthetic studies /studio/orbit, /studio/district and /studio/zen remain separate from live student data. Their scene imagery has been removed. The [API inventory](TECHNICAL_OWNERSHIP_GUIDE.md) and [scope of testing](TEST_RESULTS.md) supplement this map. A regression column names checks to perform and does not certify full parity.
