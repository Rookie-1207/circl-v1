# Verification record · 15 December 2026

All sessions used local synthetic accounts, disposable PostgreSQL and Chrome. The local preview injects a test session outside the repository. Never deploy that wrapper. The application and its API run real transactions. No live student or production account participated.

## Baseline and regression

Started from clean design/circl-worlds at 768f3698bf70fcf640af9167bef6a0e44b77837e. The old and new versions passed workspace type checking, 16 API unit tests across seven files, three window tests per timezone (Asia/Kolkata and America/New_York), the browser suite and two synthetic campus boundaries. Integration counts went from five to six after adding Signals. Final workspace build passed using placeholder public auth config. No standalone lint result. Migration 009 committed successfully against minimal local users and connections tables. Full local suites used schema push. An upgrade on a representative staging copy remains open.

Reproduce with the repository toolchain, Chrome, disposable loopback PostgreSQL and the local variables in [integration.sh](../../scripts/integration.sh). Use only an empty database ending in _test. The campus script needs local database creation rights. The integration script populates persistent fixtures.

```sh
pnpm typecheck
pnpm build
pnpm --filter @workspace/api-server test
for zone in America/New_York Asia/Kolkata
do
  TZ=$zone node --experimental-strip-types --test scripts/windows.test.mjs
done
CIRCL_BROWSER=1 VITE_OUTCOMES=true VITE_SYNTHETIC=true bash scripts/integration.sh
bash scripts/campus-boundary.sh
```

## Journey ledger

Numbers refer to the 48 requested flows. Browser means a scripted interaction. API means isolated integration assertions. A screenshot proves only the rendered state.

|Flows|What the evidence establishes|What is still open|
|---|---|---|
|1–4, 33|Login and signup captures, guest solo break, restored session, synthetic admission refusal and recovery|First impressions, optional onboarding wizard, real email registration and recovery|
|5–8|[Coffee](after/social.png), [weekend travel](after/weekend.png), sports and hackathon positive API matches and empty searches in Chrome|Real supply and team formation|
|9–14|[Published](after/published.png) and withdrawn in browser. API replacement, overlapping windows, party and audience filters, elapsed expiry and stale acceptance. [Empty search](after/empty.png)|No edit in place. Replace clears pending interest. No real-world availability guarantee|
|15–19|[Interest](after/interest.png), sender-only withdrawal, simultaneous duplicate requests, acceptance surviving withdrawal, rejection, conversation permissions and 51-message pagination via API|Two physical clients and delivery under poor networks|
|20–26|[Create](after/create.png), cancellation, API approvals, one-seat contention, leave, full roster, cancellation race and schedule conflict|Chat proposal drafted in code. No two-party voting or verified proposal-to-booking session|
|27–29|Break filter, exact cutoff to one millisecond, time controls, notifications read and clear|Long-term timetable accuracy, delivery on locked phones|
|30–32, 34|Browser block/unblock, API suppression, reports, moderator decisions, appeal, account deletion, export and purge fixtures|Independent human response and hosted identity erasure|
|35–44|Materials, graphics, topographical, intensity endpoints, surface, finish, density and motion. Restore then reload returned Forma and 65. Keyboard focus returned after dismissing a sheet|Fresh hosted sign-in, multiple devices, every combination on every screen|
|45|Offline feed, [injected 503](after/error.png) then successful coffee retry, database outage and recovery|Extended outages and network switching|
|46–48|Phone and desktop paths, [preservation map](FEATURE_PRESERVATION_MATRIX.md), synthetic campuses north and south|Physical devices, assistive technology and exhaustive parity|

Primary checks live in [browser](../../scripts/browser.mjs), [Signals](../../artifacts/api-server/integration/signals.test.mjs), [campus](../../artifacts/api-server/integration/campus.test.mjs) and [roster](../../artifacts/api-server/integration/activity-roster.test.mjs). The visual captures and throttling were additional local runs outside CI.

## Accessibility and performance

Chrome with axe-core 4.14.1 reported zero violations on the ten final states below at 360 × 780. A first pass caught contrast issues on calendar and people links. After correction the 20 material × graphic Home samples at 390 × 844 also returned zero violations. Other preferences rotated across samples. Reduced motion was requested for accessibility scans. This does not establish WCAG conformance. Test VoiceOver, TalkBack, focus at zoom, forced colors, alternate scripts and virtual keyboard occlusion on hardware.

Home document width equalled viewport width at 320, 360, 390, 430, 768 landscape, 1024, 1280, 1440 and 1920 CSS pixels. This cannot detect every clipped child. [Desktop](after/desktop.png) is 1440 × 920. The [18-second tour](tour.mp4) uses Chrome screencast frames at 390 × 844 encoded at 25 fps. It demonstrates actions rather than a frame-rate measurement.

A single local 390 × 844 Chrome sample with 4× CPU throttling, 100ms latency and 500000/150000 bytes per second down/up recorded LCP 1464ms, cumulative layout shift 0.094 and observed event duration 56ms. Across 90 animation frame samples, median interval was 33.5ms and p95 was 35ms. No field INP or sustained 60fps result. Reserve layout space around late content and profile SVG cost on real low-end phones before expanding motion. Captures precede final memoization and expiry housekeeping. Additional empty, error and Studio captures used the final build.

## Paired mobile captures

|Route|Before|After|
|---|---|---|
|/login|[Worlds](before/old-login.png)|[Intersection](after/new-login.png)|
|/signup|[Worlds](before/old-signup.png)|[Intersection](after/new-signup.png)|
|/dashboard|[Worlds](before/old-dashboard.png)|[Intersection](after/new-dashboard.png)|
|/discover|[Worlds](before/old-discover.png)|[Intersection](after/new-discover.png)|
|/happening-now|[Worlds](before/old-happening-now.png)|[Intersection](after/new-happening-now.png)|
|/matches|[Worlds](before/old-matches.png)|[Intersection](after/new-matches.png)|
|/conversations|[Worlds](before/old-conversations.png)|[Intersection](after/new-conversations.png)|
|/notifications|[Worlds](before/old-notifications.png)|[Intersection](after/new-notifications.png)|
|/profile|[Worlds](before/old-profile.png)|[Intersection](after/new-profile.png)|
|/settings|[Worlds](before/old-settings.png)|[Intersection](after/new-settings.png)|
