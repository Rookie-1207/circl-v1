#!/usr/bin/env bash
set -eu
: "${PGPORT:?Set the isolated local PostgreSQL port}"
export SUPABASE_URL=https://placeholder.supabase.co CIRCL_TEST_ISSUER=https://placeholder.supabase.co/auth/v1
export SUPABASE_JWT_SECRET="$(openssl rand -hex 32)"
export CIRCL_TEST_JWT_SECRET="$SUPABASE_JWT_SECRET"
unset SUPABASE_JWT_ISSUER SUPABASE_JWT_AUDIENCE CIRCL_WEB_DIR
for campus in north south; do (
 export CIRCL_CAMPUS="$campus" PORT="${CIRCL_TEST_PORT:-39883}"
 export CIRCL_TEST_API=http://127.0.0.1:$PORT
 db=campus$(date +%s)$$_test
 createdb -h 127.0.0.1 -p "$PGPORT" "$db"
 export DATABASE_URL="postgres://$(whoami)@127.0.0.1:$PGPORT/$db"
 pnpm --filter @workspace/db push
 node artifacts/api-server/dist/index.mjs &
 server=$!
 trap 'kill "$server" 2>/dev/null || true' EXIT
 sleep 2
 kill -0 "$server"
 node scripts/campus-boundary.mjs
); done
