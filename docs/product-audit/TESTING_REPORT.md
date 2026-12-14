# QA evidence • 14 December

Local Node 22, pnpm 10.26.1, Chrome, disposable PostgreSQL on loopback. No production user data or changes. Baseline 081e112 build, 14 API unit tests, 3 integration tests and existing browser suite passed. Final frozen install, workspace build including typecheck, 14/14 Vitest cases across five files, 3/3 database tests and extended browser suite passed. No hosted CI result inferred.

|Surface|Observed result and boundary|
|---|---|
|Authentication|Missing and malformed credentials and expired synthetic JWT rejected. Signed-out invite → login → restored synthetic session → exact plan passed. Real password signup, email confirmation, login, logout, reset, account switch, token refresh and provider outage pending.|
|Privacy and lifecycle|campus.test.mjs checks no-store, owner-only section and student type, duplicate and unauthorized requests, both chat directions blocked, other account alerts protected and unblocking. Soft delete and purge fixtures pass. Real file cleanup, account recovery and report adjudication unverified.|
|Activities and dashboard|activity-roster.test.mjs exercises invalid duration, detail, host-only decisions, privacy and concurrent seat approval. scripts/browser.mjs checks date prefill, keyboard search, detail navigation, plan creation, cancellation, time fit and templates. Every category, time zone, leave flow and deep link beyond the feed cap still need review.|
|Social|Profile read, patch, blank bio and search score passed. Requests, send, accept, decline, Sent, chat submission, history, preferences, alerts clear/cancel and unblock passed. Pass permanence and recipient notification delivery outside the app remain unverified.|
|Layout|Ten routes checked at 390 and 1366 CSS px for document width. 669 dark Forest survives refresh. 360 phone flow exercised. Other palette combinations, keyboard-only pass, assistive technology, Safari, physical phones and iOS keyboards pending.|
|Solo|Selected exercise, started timer, reloaded, marked useful, checked seven-day summary, downloaded JSON and erased history. Test checks suggested filename, not content. Early confirmation is intentional. No proof of actual time spent.|
|Failure and recovery|Aborted activity requests show schedule unavailable. Separate local Chrome probe delayed feed 1.4 s, navigated back to timer and discarded it. Simulated empty feed exposed both Solo and create paths. Profile name edit, reload and restore passed. Isolated server with unreachable local DB returned 503 on readiness. No complete backend outage, multi-hour offline or interrupted upload certification.|

## Reproduction and failures

Use DEPLOYMENT.md and scripts/integration.sh with a new local database ending in _test, a free CIRCL_TEST_PORT and CIRCL_BROWSER=1. The script pushes schema, builds, provisions synthetic tokens and starts a temporary API. Run pnpm build with non-secret test web configuration, pnpm --filter @workspace/api-server test, pnpm audit and pnpm audit --prod. Tests persist rows. Keep the server loopback-only. This review used a local loopback bind override.

Initial timer test timed out because the fixture had already booked a plan less than five minutes away. Moved solo verification before booking. Orval initially inferred Query v4 in isolated generation. Pinned generator output to v5 and added dom.iterable to client TypeScript libraries after Headers.entries failed. Rebuilt and reran the full suite. No known red final local checks.

## Before inviting real students

Run two hosted accounts in staging with provider email and storage. Exercise expired and reused recovery links, reject cross-account data after signout, confirm allowlisted redirects, verify uploads and deletion against storage, test private activity access after block, report review, campus admission, backup restore, notification opt-out and network loss during mutations. Record build, browser, account roles, expected vs actual and scrubbed trace. Stop launch on leakage, unrecoverable actions or missing moderation.
