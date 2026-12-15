// Session pooling routes by username. Pin the provider host and the staging role.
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
  const direct = db.hostname === "db." + ref + ".supabase.co";
  const session =
    db.hostname === "aws-1-eu-west-1.pooler.supabase.com" &&
    db.username === "circl_stage_api." + ref &&
    db.port === "5432";
  if (
    (!direct && !session) ||
    (db.port && db.port !== "5432") ||
    !db.username ||
    db.pathname !== "/postgres" ||
    db.search !== "?sslmode=verify-full" ||
    db.hash ||
    !db.password
  )
    throw Error("Invalid staging database");
  if (
    env.SUPABASE_URL !== origin ||
    builtOrigin !== origin ||
    env.SUPABASE_JWT_SECRET ||
    env.SUPABASE_JWT_ISSUER ||
    env.SUPABASE_JWT_AUDIENCE ||
    env.NODE_ENV !== "production" ||
    web.protocol !== "https:" ||
    web.origin !== env.CORS_ORIGIN ||
    !env.CIRCL_CAMPUS?.startsWith("staging-")
  )
    throw Error("Staging configuration mismatch");
}
