# Circl

[Circl Worlds visual review](docs/product-audit/WORLDS.md) · [Watch the mobile interaction recording](docs/product-audit/world-tour.mp4)

**Private demo ready. Student pilot on hold.** [Launch gate](docs/product-audit/LAUNCH_GATE.md) · [Phase V changes and comparisons](docs/product-audit/PHASE_V.md) · [Architecture](docs/product-audit/TECHNICAL_INTERVIEW_GUIDE.md) · [Performance](docs/product-audit/PERFORMANCE_BENCHMARKS.md) · [Engineering walkthrough](docs/product-audit/OWNERSHIP.md)

Circl helps students find a realistic use for a gap between classes. Set a deadline or add a private weekly timetable. TimeFit checks when a session actually ends, who can attend and whether a place is available. Hosts can allow instant joining or review requests.

Try a 15-minute solo break without an account. For social plans, campus admission is operator-controlled when campus mode is enabled. Only hosts and confirmed participants receive the protected venue. An instant join grants that access.

<img src="docs/product-audit/world-login.png" alt="Try a solo break before registration" width="280"> <img src="docs/product-audit/world-dashboard.png" alt="Mobile Home with break controls" width="280"> <img src="docs/product-audit/world-timefit.png" alt="A 20-minute session before a data structures class" width="280">

[Sign in](docs/product-audit/world-login.png) · [Desktop](docs/product-audit/world-desktop.png) · [Mobile dashboard](docs/product-audit/world-dashboard.png) · [World selector](docs/product-audit/world-gallery.png) · [Mobile plans](docs/product-audit/world-activities.png) · [API contract](lib/api-spec/openapi.yaml) · [Deployment](DEPLOYMENT.md)

Screenshots show the real application connected to local PostgreSQL with fictional test accounts.

**Five-minute review.** Follow the diagrams below, then trace [TimeFit](docs/product-audit/TIMEFIT_ENGINE.md) and the roster test. The project evolved from social discovery to timetable-aware booking, then isolated release checks. Two one-minute local runs with 30 synthetic clients completed 3,726 calls with zero errors and p95 of 54.4 and 61.2 ms. Hosted identity, outage recovery and real demand remain open. AI assisted coding, testing and documentation. See [ownership exercises](docs/product-audit/OWNERSHIP.md) and [staging instructions](docs/product-audit/FOUNDER_ACTIONS.md).

## Product walkthrough

1. Create a profile with interests, availability, university and what you want to do. Discovery is opt-in and shows shared tags.
2. Send a connection request. The recipient can review it and open a one-to-one conversation after accepting.
3. Open **Activities** and select **Create** to host a public or connections-only plan. Capacity is the guest count, excluding the host.
4. Review requests under **My plans**. Only hosts see pending requests. Confirmed participants can see the roster. A withdrawal releases the spot.
5. Follow updates in Alerts. Settings lets each person mute specific kinds of in-app notifications, change themes and manage blocked accounts.

### Navigation and personalization

Home shows a rolling seven-day calendar with confirmed plans. Pick a free day and select **Add plan** to start with the date filled in. Use **⌘ K** or **Ctrl K** to search current activities, conversations and pages. The search icon opens the same menu on a phone.

Settings offers four illustrated worlds and six accent palettes with independent Light, Dark and System modes. Preferences are stored by account in the current browser. The campus illustration uses inline SVG and the local clock. Decorative motion respects the device’s reduced-motion preference.

## Run locally

Use Node.js 22, pnpm 10.26.1, PostgreSQL and a Supabase Auth project. The API and web client can run from one process. Start with an empty local database. Fill in the required values in the copied environment file and keep it private.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
createdb circl
```

After editing the file, load the variables in the same terminal. Quote any values containing shell special characters.

```sh
set -a
source .env
set +a
pnpm --filter @workspace/db push
pnpm run build
node artifacts/api-server/dist/index.mjs
```

Open [Circl locally](http://localhost:8080). Allow the local origin and /reset-password redirect in Supabase. For hot reload, run the API and start the web workspace separately with `PORT=5173 pnpm --filter @workspace/circl dev`. Vite proxies /api to port 8080.

## Design and data flow

```mermaid
flowchart LR
  UI[React and Wouter] -->|Sign in| Auth[Supabase Auth]
  UI --> Query[TanStack Query]
  Query -->|Bearer token| API[Express API]
  Spec[OpenAPI] -->|Orval| Query
  Spec -->|Zod validators| API
  API --> DB[Drizzle and PostgreSQL]
```

```mermaid
erDiagram
  USERS ||--o{ ACTIVITIES : hosts
  ACTIVITIES ||--o{ ACTIVITY_PARTICIPANTS : receives
  USERS ||--o{ ACTIVITY_PARTICIPANTS : requests
  USERS ||--o{ CONNECTIONS : initiates_or_receives
  USERS ||--o{ CONVERSATIONS : participates
  CONVERSATIONS ||--o{ MESSAGES : contains
  USERS ||--o{ MESSAGES : sends
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ REPORTS : submits
  USERS ||--o{ USER_BLOCKS : manages
```

**Concurrent approvals.** Each roster mutation locks the activity row in PostgreSQL. The host decision counts accepted seats under that lock, changes membership and capacity, and writes the notification in the same transaction. The integration suite races two approvals for one vacancy and expects one success and one conflict.

**Discovery.** SQL filters existing connections, passes, blocks and deleted profiles. Distinct case-insensitive overlaps contribute 15 points per interest, 20 per shared intent and 10 per availability tag. Scores start at 30 and cap at 100. A stable user ID breaks ties before returning 30 rows. The points express tag overlap, not a predicted probability. Offset pages can shift as people make changes.

**Messaging.** PostgreSQL selects the latest preview per thread. Each request reads up to 50 messages by ID and uses the oldest ID to fetch earlier history. Chat polls every five seconds. Polling keeps operational complexity low at the cost of repeated reads and a short delay.

## Verification

Run the following against a new disposable database. The integration script refuses nonlocal URLs and requires the database name to end in _test. It writes test records and creates a temporary Auth schema for the maintenance test.

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test
createdb circl_test
DATABASE_URL=postgresql://localhost/circl_test CIRCL_BROWSER=1 bash scripts/integration.sh
```

Chrome must be installed for CIRCL_BROWSER=1. Omit the flag for database tests only. The browser run builds a placeholder client, injects local test sessions and exercises the actual API. Rebuild with the intended public Supabase configuration before serving real users. The browser fixture never authenticates against a hosted account.

- [Roster concurrency and privacy](artifacts/api-server/integration/activity-roster.test.mjs)
- [Discovery, messaging, preferences and blocking](artifacts/api-server/integration/campus.test.mjs)
- [Account cleanup and rollback](lib/db/purge.test.mjs)
- [Chrome flows at 390 and 1366 pixels](scripts/browser.mjs)

Regenerate clients after changing the contract with `pnpm --filter @workspace/api-spec codegen`. See [deployment checks](DEPLOYMENT.md) for hosted verification and remaining limitations.
