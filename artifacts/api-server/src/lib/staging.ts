// Use a direct staging database endpoint. Pooler aliases need independent verification.
export function checkStaging(env: NodeJS.ProcessEnv, builtOrigin: string) {
  const ref = env.CIRCL_STAGING_REF;
  if (
    !ref ||
    !/^[a-z0-9]{20}$/.test(ref) ||
    !env.CIRCL_PRODUCTION_REF ||
    ref === env.CIRCL_PRODUCTION_REF
  )
    throw Error("Invalid staging reference");
  const origin = "https://" + ref + ".supabase.co";
  const db = new URL(env.DATABASE_URL ?? "");
  const web = new URL(env.CORS_ORIGIN ?? "");
  if (db.protocol !== "postgresql:" && db.protocol !== "postgres:")
    throw Error("Expected PostgreSQL");
  if (
    db.hostname !== "db." + ref + ".supabase.co" ||
    db.pathname !== "/postgres" ||
    db.search !== "?sslmode=verify-full" ||
    db.hash ||
    !db.password
  )
    throw Error("Invalid staging database");
  if (
    env.SUPABASE_URL !== origin ||
    builtOrigin !== origin ||
    env.SUPABASE_JWT_ISSUER ||
    env.SUPABASE_JWT_AUDIENCE ||
    env.NODE_ENV !== "production" ||
    web.protocol !== "https:" ||
    web.origin !== env.CORS_ORIGIN ||
    !env.CIRCL_CAMPUS?.startsWith("staging-")
  )
    throw Error("Staging configuration mismatch");
}
