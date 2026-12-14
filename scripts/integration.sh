#!/usr/bin/env bash
set -euo pipefail
# Run only against a disposable database. These tests persist fixture rows.
: "${DATABASE_URL:?Set a disposable local DATABASE_URL}"
node -e 'let url=new URL(process.env.DATABASE_URL);if(!["localhost","127.0.0.1"].includes(url.hostname)||!url.pathname.endsWith("_test")||url.search)throw Error("Expected a local *_test database without query parameters")'
export PORT="${CIRCL_TEST_PORT:-39871}"
export CIRCL_MODERATORS="$(node -p '[crypto.randomUUID(),crypto.randomUUID()].join(",")')"
export SUPABASE_URL=https://placeholder.supabase.co
export SUPABASE_JWT_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
export CIRCL_TEST_API="http://127.0.0.1:$PORT" CIRCL_TEST_ISSUER="$SUPABASE_URL/auth/v1" CIRCL_TEST_JWT_SECRET="$SUPABASE_JWT_SECRET"
unset SUPABASE_JWT_ISSUER SUPABASE_JWT_AUDIENCE CIRCL_WEB_DIR
pnpm --filter @workspace/db push
pnpm --filter @workspace/api-server build
if [[ "${CIRCL_BROWSER:-}" == 1 ]]; then
  export VITE_SUPABASE_URL="$SUPABASE_URL" VITE_SUPABASE_ANON_KEY=placeholder
  export CIRCL_WEB_DIR="$PWD/artifacts/circl/dist/public"
  pnpm --filter @workspace/circl build
fi
node artifacts/api-server/dist/index.mjs &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..30}; do
  kill -0 "$server"
  if curl -fsS "$CIRCL_TEST_API/api/readyz" >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS "$CIRCL_TEST_API/api/readyz"
node --test artifacts/api-server/integration/*.test.mjs
node --test lib/db/purge.test.mjs
if [[ "${CIRCL_BROWSER:-}" == 1 ]]; then
  node scripts/browser.mjs
fi
node --test lib/db/expiry.test.mjs
node --test scripts/db-recovery.test.mjs
