# Circl implementation audit · 12 December 2026

[Canonical main at 9801257](https://github.com/Rookie-1207/circl-v1/tree/9801257291c4dd729873e882242eb92940a28fd9) · Clean checkout before this report. The latest merge brings in host review and seat protection (13b354f), following Supabase and local API work (fc5487a) and test setup changes (22fb942). No application edits.

**Release assessment.** The activity roster is the strongest demonstrated feature. A host can review requests and the database protects the last seat. The missing product moment is what happens after a decision. A participant needs to learn the result, find the plan again and be able to withdraw. Demonstrate this with two real accounts before expanding the feature set.

## Evidence and limits

- Apple Silicon, Node 26.0.0, pnpm 12.11.2. Frozen install, workspace typecheck and API build passed. CI specifies Node 22 and pnpm 10.26.1. This run does not establish the remote CI result.
- Clean web build and Vitest failed to load Rollup's Darwin ARM64 module. Workspace overrides remove it and other native packages (pnpm-workspace.yaml lines 82–129). Supplied matching Rollup 4.62.2, Lightning CSS 1.32.0 and Tailwind Oxide 4.3.2 native packages through a temporary external NODE_PATH. Both then passed. The web build used placeholder Supabase values, PORT and BASE_PATH. Main JS was 983 kB minified, 288 kB gzip.
- 14 Vitest cases passed across auth, blocks, deletion, health and reports. The separate artifacts/api-server/integration/activity-roster.test.mjs passed against the built API and fresh local PostgreSQL after Drizzle schema push. It checked request privacy, host decisions, rejection, repeated approval, concurrent approvals with one remaining seat, roster visibility and full listing.
- A separate temporary local smoke check used two synthetic identities and the same local test setup. It checked HTTP success for the operations below, asserted the second person appeared in discovery and verified the received message text. This check is not committed. No real emails, hosted accounts or production data were used. Local processes stopped.
- Working means the named operation passed within that scope. Partially working indicates a concrete gap. Broken includes deterministic code defects identified by inspection. Needs verification means no sufficient runtime evidence. Not implemented means absent from the audited checkout. No browser, device, real Supabase, Docker or live deployment certification.

## Architecture and ownership

React and Vite render a Wouter SPA in artifacts/circl. App.tsx separates public auth routes from protected screens. Tailwind and shared UI components provide styling. Supabase manages sessions. lib/supabase.ts supplies the token to the generated TanStack Query client in lib/api-client-react. Happening Now instead uses its own fetch helper and local state alongside query polling. Activity operations are absent from lib/api-spec/openapi.yaml, so generated clients and validators do not cover this feature.

The Node HTTP entry point loads Express 5 in artifacts/api-server. src/routes/index.ts mounts health before authentication. middlewares/auth.ts verifies Supabase tokens, maps the subject to a local user and provisions the profile on first use. Routes use generated Zod schemas and handwritten validation, Drizzle and PostgreSQL. Data access and business decisions mostly live together in route handlers. Keep the monolith and extract transactions where multiple writes must succeed together.

lib/db/src/schema defines nine tables. Users own activities, activity_participants joins users to activities, connections track decisions, conversations link two users and messages reference conversations and senders. Notifications, reports and user_blocks support user controls. Foreign keys and indexes cover common relationships. Unique activity/user membership plus transactional host decisions protect capacity. Connection and conversation uniqueness is directional. Schema push and migrate-p0.mjs provide setup and selected patches. There is no ordered migration history to reproduce an upgrade. A clean push proves nothing about existing hosted schema parity.

## Feature inventory

| Feature | Status | Evidence and remaining work |
| --- | --- | --- |
| Signup, email confirmation, password login, logout, forgot/reset password, persisted sessions and protected redirects | Needs verification | Auth provider and pages wired. Exercise email links and session transitions with hosted Supabase. |
| API identity and first profile | Working | New local identities provisioned through authenticated requests. |
| Profile edit, completion and public profile | Partially working | Bio and interest patch and profile reads passed. Academic fields, goals, links, avatar URL, availability and looking-for controls exist. Completion counts 11 checks including both social links but ignores availability and intent. |
| Clearing saved optional profile text | Broken | pages/profile.tsx 109–124 serializes blanks as undefined. JSON omits them and routes/users.ts 72–92 updates only supplied fields. Test explicit clearing after reload. |
| Dashboard | Working | Stats endpoint returned success. Counts, categories and recent connections need UI reconciliation. |
| People discovery, search, category, university and ranking | Partially working | Found the second profile. Search and university are SQL filters. Category and ranking happen after an unordered 500-row cap. UI exposes search and category. |
| Connect, accept and start conversation | Working | Two-user request, acceptance and linked conversation passed locally. |
| Pass, reject, pending and accepted tabs, profile actions | Needs verification | UI and handlers exist. Any previous connection row excludes both users from discovery, including passes and rejections. Decide whether that should last indefinitely. |
| Activity creation, list, details, join requests, review, rejection, full state and rosters | Working | Local integration test passed. Capacity counts accepted guests separately from host. |
| Date, indoor, category, available seats, distance and connections-only visibility | Needs verification | Inspect with venue coordinates and local time zones. Server-local day boundaries and a 200-row cap before visibility filtering can omit relevant plans. |
| Activity cancellation | Partially working | Host DELETE route marks cancelled. No matching action found in happening-now.tsx. |
| Withdraw, leave, edit activity and decision alerts | Not implemented | No corresponding participant exit or edit routes or decision notification writes. |
| Inbox, chat, send, receive and read state | Partially working | Message round trip passed. Five-second chat polling. History and preview defects below. |
| Push-based live chat | Not implemented | Polling is adequate for an initial demo if message ordering is fixed. |
| In-app notifications | Partially working | Connection notification list and mark-all returned success. Single-read handler exists. Latest 100 only. Activity decisions are missing. |
| Notification preferences | Broken | settings.tsx 167–181 renders three defaultChecked switches with no persistence or delivery effect. |
| Theme selection, mobile navigation, loading, empty and error states | Needs verification | Light, dark and system controls exist. Check keyboard use, narrow screens and network failure in a browser. |
| Block, list blocks and unblock | Working | API sequence passed. Verify consistent presentation across matches, dashboard, notifications and existing chats. |
| Profile and message reporting | Partially working | UI and submission route exist with test coverage. No reviewer workflow located. |
| Account deletion | Partially working | DELETE succeeded. API sets deletion timestamps and denies deleted accounts. No scheduled purge or restore job found for the promised 30-day process. |
| Production service | Needs verification | Dockerfile, deployment guide and Actions workflow exist. No confirmed live release or root README. |

## Defects that change product behavior

Paths below are relative to artifacts/api-server/src unless noted.

1. **Chat can hide new messages.** routes/conversations.ts 144–145 orders ascending then limits to 500. Message 501 falls outside every refresh. Lines 86–87 take a global five-times-conversation-count sample, so one busy thread can displace another's preview. Fetch the newest page with a stable timestamp and ID cursor, reverse for display and select one latest row per thread. Test 501 messages and a quiet second thread.
2. **Connection decisions can drift.** routes/connections.ts 145–195 checks recipient but lacks a pending-state condition. Status, conversation and notification writes are separate. Enforce one valid transition transactionally, make retries idempotent and define reciprocal request behavior before changing directional constraints. Test repeated decisions and partial failure.
3. **Compatibility overstates precision.** routes/users.ts 171–215 starts at 30, adds 15 per shared interest, 20 per shared looking-for value and 10 per shared availability value, capped at 100. Goals text and actual activity attendance do not contribute. Rank before pagination, normalize repeated choices and show concrete reasons such as shared badminton and Saturday availability. Avoid presenting the number as a probability.
4. **Deployment instructions leave a routing gap.** DEPLOYMENT.md proposes separate Vercel and Railway hosts. The generated client defaults to relative paths and activities call /api directly. The documented steps omit a production proxy or shared API origin. Use one same-origin rewrite and test direct SPA links. src/index.ts returns 200 on /healthz even when the app serves 503. Add a readiness check for app and database availability.

## Recommended implementation order

1. **Reproducible baseline.** Restore platform-native dependencies, verify clean macOS and Linux installs using CI versions, add disposable PostgreSQL integration coverage to CI and version schema changes. Require successful clean and upgrade runs. Confirm production API routing and readiness in staging.
2. **Protect user trust.** Fix profile clearing, false preference controls, message paging, connection transitions and deletion promises. Add regression tests for each. Verify block and deletion behavior across every user surface.
3. **Finish the activity journey.** Bring activities into OpenAPI, add decision alerts and a durable list of hosted and joined plans, then withdrawal and cancellation with capacity reconciliation. Verify with a host and two guests on mobile and desktop from signup through the last-seat decision.
4. **Improve discovery and presentation.** Rank eligible candidates before paging. Explain matches through shared plans and times. Prioritize intent and availability in onboarding. Standardize cards, spacing, typography, navigation and accessible feedback around the same journey. Split route bundles and measure again.
5. **Release evidence.** Run hosted signup, recovery, connection, chat and activity browser tests. Publish a verified demo link, setup instructions, architecture and schema diagrams, screenshots and a short two-person walkthrough. Document the concurrency test as a concrete engineering result.
