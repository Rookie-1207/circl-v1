import { expect, it } from "vitest";
import { checkStaging } from "../lib/staging";
it("requires a distinct direct project and a matching client build", () => {
  const ref = "a".repeat(20);
  const web = "https://" + ref + ".supabase.co";
  const env = {
    CIRCL_STAGING_REF: ref,
    CIRCL_PRODUCTION_REF: "b".repeat(20),
    NODE_ENV: "production",
    SUPABASE_URL: web,
    CIRCL_CAMPUS: "staging-test",
    CORS_ORIGIN: "https://example.invalid",
    DATABASE_URL:
      "postgresql://test:dummy@db." +
      ref +
      ".supabase.co/postgres?sslmode=verify-full",
  } as NodeJS.ProcessEnv;
  expect(() => checkStaging(env, web)).not.toThrow();
  for (const patch of [
    { CIRCL_PRODUCTION_REF: ref },
    { SUPABASE_JWT_ISSUER: "override" },
    { DATABASE_URL: env.DATABASE_URL + "&host=unexpected" },
    { SUPABASE_URL: "https://other.invalid" },
    { CIRCL_CAMPUS: "live" },
  ])
    expect(() => checkStaging({ ...env, ...patch }, web)).toThrow();
  expect(() => checkStaging(env, "https://other.invalid")).toThrow();
});
