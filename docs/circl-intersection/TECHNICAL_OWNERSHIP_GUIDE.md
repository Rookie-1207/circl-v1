# Engineering walkthrough

Trace a search from [App](../../artifacts/circl/src/App.tsx) through Dashboard → Intentions.run → customFetch → [router](../../artifacts/api-server/src/routes/index.ts) → [requireAuth](../../artifacts/api-server/src/middlewares/auth.ts) → [signals](../../artifacts/api-server/src/routes/signals.ts). React Query caches the owner's Signal. Search results live in component state and clear after 30 seconds or changed criteria. The optional search note ranks returned candidates locally by shared terms. Publishing sends the note to PostgreSQL. Respect that distinction when adding analytics.

## Matching and privacy

- The API validates dates, category and party size. SQL filters for overlapping declared windows, compatible party sizes and the same category. The visible predicate checks self, audience, discovery, deletion, restrictions, bilateral blocks and expiry. Results contain the intersecting interval, up to 30 candidates. Relevance ranking is limited to that set. Users can infer aspects of a published window through repeated searches. Never represent it as confidential.
- A campus is a deployment boundary. Separate issuer, service and database per institution, with admission enabled on hosted instances. University profile text carries no authority. The synthetic two-campus check is evidence about the boundary infrastructure. The new Signal scenarios ran within one instance.
- [Schema](../../lib/db/src/schema/connections.ts) makes owner unique. POST locks the owner and compares previous ID before replacing the row. This prevents two tabs from silently overwriting one another. Replacement and deletion cascade to linked pending requests. [Connection decisions](../../artifacts/api-server/src/routes/connections.ts) clear the reference so accepted friendships survive. A pair lock serializes simultaneous requests. Only the sender may delete a pending request.
- The [worker](../../artifacts/api-server/src/index.ts) deletes expired Signals at startup and on its minute cycle. Search and decisions check expiration independently. Cleanup can lag through outages. A result already displayed can persist briefly after withdrawal. Never depend on the display for authorization. A conflict after cleanup may require refreshing before publishing. Signal expiry does not erase every notification or backup.
- Each process budgets eight publications and fifteen invitations per subject per 15 minutes. The limits reset on restart. Before scaling out, centralize limits and verify trusted proxy configuration. Review visibility of free text, report context retention, logs, backup deletion and grants with the operator.

## Coordination

[TimeFit](../product-audit/TIMEFIT_ENGINE.md) works with a local timetable or manual deadline. Signals deliberately show declared windows. A precise calendar subtraction could expose other commitments. A privacy-reviewed fit check is future work. [Activities](../../artifacts/api-server/src/routes/activities.ts) uses overlaps, transaction locks and separate statements to see the winning commit. Two hosts competing for the same guest and two guests competing for one spot are different races. Confirmed members and the host see protected venue details. Do not put private locations in public titles or notes.

[Conversations](../../artifacts/api-server/src/routes/conversations.ts) handles accepted relationships and paginated messages. Suggest a plan fills a draft for review. Messages and booking state remain separate. [Cases](../../artifacts/api-server/src/routes/cases.ts) and [reports](../../artifacts/api-server/src/routes/reports.ts) enforce moderation decisions. Human staffing and independence remain operational requirements.

## Visual engineering and practice

Read [the design specification](DESIGN_BLUEPRINT.md) alongside ThemeProvider, paint, Gallery and Print. Follow a material choice from preview to root CSS variables to account-scoped storage. The SVG is decorative. All actions must work at zero intensity. Compare the throttled run in [test evidence](TEST_RESULTS.md) before adding per-frame work.

|Interview question|Exercise and expected observation|
|---|---|
|Why carry a previous ID instead of upserting blindly?|Open two local tabs, replace the same Signal twice and observe one conflict. Explain why silent changes to audience matter.|
|Why use a foreign key for interest?|Run the Signal integration test. Compare withdrawal before and after acceptance. Trace what would break without detaching accepted rows.|
|Can two hosts double-book one person?|Read the competing joins in campus.test.mjs and draw the lock order. Move an end time one millisecond across the next start and predict the result.|
|How do you protect a private timetable?|Inspect the request body during search. Compare it with the finishBy filter and list what each reveals.|
|How would you tune the print for a slower phone?|Change the harmonic amplitude on a local branch, compare Lite and Full, measure frame intervals and run reduced-motion and keyboard checks.|
|Which release claims can you defend?|Demonstrate a local transaction, then explain why a benchmark cannot establish voluntary student return.|

## Release and recovery

Follow [deployment](../../DEPLOYMENT.md) and [staging verification](../product-audit/STAGING_VERIFICATION.md). Back up and rehearse restore on an isolated clone. Apply [009](../../lib/db/migrations/009_signals.sql) after 008 before enabling this API. Confirm browser roles cannot read tables directly. Run readiness, two-session consent, expiry, deletion and admission checks. For rollback stop writes, reconcile pending contextual invitations before reverting to old handlers that lack expiry checks, keep the additive schema and retain a recovery snapshot. Rehearse any destructive reversal on a disposable clone only.

## API inventory

Literal registrations grouped by router under /api. See source for gates, validation and aliases. Generated OpenAPI covers only part of this service. Signal calls and sender withdrawal currently use customFetch.

- [activities](../../artifacts/api-server/src/routes/activities.ts) — `DELETE /activities/:id`, `DELETE /activities/:id/join`, `GET /activities`, `GET /activities/:id`, `PATCH /activities/:id/participants/:participantId`, `POST /activities`, `POST /activities/:id/join`
- [blocks](../../artifacts/api-server/src/routes/blocks.ts) — `DELETE /users/:id/block`, `GET /users/me/blocks`, `POST /users/:id/block`
- [cases](../../artifacts/api-server/src/routes/cases.ts) — `GET /cases`, `POST /cases/:id`
- [connections](../../artifacts/api-server/src/routes/connections.ts) — `DELETE /connections/:id`, `GET /connections`, `PATCH /connections/:id`, `POST /connections`
- [conversations](../../artifacts/api-server/src/routes/conversations.ts) — `GET /conversations`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`
- [dashboard](../../artifacts/api-server/src/routes/dashboard.ts) — `GET /dashboard/stats`
- [health](../../artifacts/api-server/src/routes/health.ts) — `GET /healthz`, `GET /readyz`
- [notifications](../../artifacts/api-server/src/routes/notifications.ts) — `DELETE /notifications/read`, `GET /notifications`, `GET /preferences`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `PATCH /preferences`
- [reports](../../artifacts/api-server/src/routes/reports.ts) — `POST /reports`
- [signals](../../artifacts/api-server/src/routes/signals.ts) — `DELETE /signals/:id`, `GET /signals/me`, `POST /signals`, `POST /signals/search`
- [users](../../artifacts/api-server/src/routes/users.ts) — `DELETE /users/me`, `GET /users`, `GET /users/:id`, `GET /users/me`, `GET /users/me/export`, `PATCH /users/me`
