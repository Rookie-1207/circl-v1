# Deploying Circl

The recommended deployment uses one Node service for the compiled React app and Express API. Browser requests use /api on the same origin. Direct links such as /happening-now and /reset-password fall back to the React entry point. Unknown API routes return JSON.

## Configuration

| Value | Scope | Purpose |
| --- | --- | --- |
| VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY | Public build | Supabase project URL and public client key |
| SUPABASE_URL and SUPABASE_JWT_SECRET | Runtime only | Authentication configuration for that project |
| DATABASE_URL | Runtime only | PostgreSQL connection |
| CORS_ORIGIN | Runtime | Allowed web origin |
| CIRCL_WEB_DIR | Runtime | Absolute or working-directory-relative client dist/public path, set in Docker |
| PORT | Runtime | HTTP port, defaults to 8080 |

Keep privileged keys out of browser variables. Set the Supabase site URL, confirmation redirects and password recovery redirect for the deployed domain. Configure the service to use /api/readyz as the readiness probe. /healthz is only a process liveness signal.

## Database

Use a private database connection for the API. Before hosting, verify that managed database APIs do not expose application tables to browser roles. For a new empty database run `pnpm --filter @workspace/db push` with the intended DATABASE_URL. For a database matching the audited 9801257 schema, back up first and test these migrations on a copy.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/migrations/001_notifications_and_history.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/migrations/002_activity_duration.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/migrations/003_discovery_consent.sql
```

Back up and rehearse before the maintenance window. Migration 003 removes future reservations for deleted guests and blocked host/guest pairs and cancels future plans of previously deleted hosts without sending retroactive alerts. Existing profiles are excluded from Discover until users enable listing in Settings. Verify signed password AMR timestamps from the hosted provider before enabling deletion.

The first two migrations add muted notification categories, the chat history index and optional activity durations. Older plans with unknown durations remain visible in Explore and are excluded from Break Finder. Compare older schemas with lib/db/src/schema before upgrading.

## Build and serve

Use the repository root as Docker context. Provide the two public build arguments and supply runtime variables from the host's environment settings. A runtime file should contain server values only. Docker sets CIRCL_WEB_DIR to /app/public.

```sh
docker build --build-arg VITE_SUPABASE_URL --build-arg VITE_SUPABASE_ANON_KEY -t circl .
docker run --rm --env-file .env.runtime -p 8080:8080 circl
```

Without Docker use the README build steps, set NODE_ENV=production for the server and set CIRCL_WEB_DIR=artifacts/circl/dist/public. Keep build dependencies available until compilation finishes.

## Account maintenance

Soft deletion immediately disables local access and records the 30-day deadline. A standalone maintenance command supports deployments where Supabase Auth and the application share one PostgreSQL database. The service process never runs the purge automatically. A separate maintenance environment needs the repository, dependencies and a privileged connection. Use the dry run first.

```sh
node lib/db/purge.mjs
```

The explicit --apply option permanently removes up to 100 expired accounts per run, including auth identities and dependent data. A missing identity aborts the transaction. Before enabling a scheduled job, verify backups, restoration, dependent records, storage ownership and support procedures on staging. Only schedule the apply command after this validation. External auth databases require separate coordination. The local integration test uses a temporary identity table and cannot establish hosted behavior.

## Release checklist

- Verify sign-up, confirmation, recovery, sign-out and refresh in real browsers with two hosted accounts.
- Confirm profile changes, connection acceptance, private plan visibility, withdrawal, cancellation, alerts, chat history, report handling and blocking across both accounts.
- Check the deployed domain, deep links, readiness, mobile keyboard and network failures. Review database permissions and monitoring.
- Verify the retention job and arrange staff review of reports. Reports are stored for manual review. There is no moderator console.
- Run the CI workflow on the remote branch and check its logs before merging. The local build does not verify the Docker image or hosting provider.

## Phase III hold

Do not roll out to students. Production now denies authenticated routes until CIRCL_CAMPUS is configured. Read docs/product-audit/CAMPUS_IDENTITY_ARCHITECTURE.md before provisioning. Set CIRCL_DOMAINS and CIRCL_MODERATORS only after operator approval. Apply 004_timefit.sql, 005_cases.sql and 006_alerts.sql after migration 003 under lib/db/migrations on a restored copy first. Schedule lib/db/expire-cases.sql only once retention is approved. VITE_OUTCOMES is off by default. Use VITE_SYNTHETIC=true in demo builds.

## Phase IV checkpoint

See [isolated staging steps](docs/product-audit/STAGING_VERIFICATION.md). After 006 apply 007_case_survival.sql inside a transaction, 008_drop_in.sql and [009_signals.sql](lib/db/migrations/009_signals.sql) in order before starting the updated server. Verify reporter deletion preserves a restricted case. Direct connections default to no trusted proxy. Configure CIRCL_PROXY_HOPS=1 only after verifying the network boundary. Nonproduction HTTP binds to loopback. The existing Render apps auto-deploy main. Do not use them for tests.
