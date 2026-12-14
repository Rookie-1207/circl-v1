// Each pilot has its own issuer, database and storage. Only the operator writes app_metadata.
export function admitted(
  claims: { email?: string; app_metadata?: Record<string, unknown> },
  env: NodeJS.ProcessEnv = process.env,
) {
  const campus = env.CIRCL_CAMPUS?.trim();
  if (!campus) return env.NODE_ENV !== "production" && !env.CIRCL_CAMPUS;
  const a = claims.app_metadata;
  if (
    !a ||
    a.campus !== campus ||
    typeof a.campus_until !== "number" ||
    !Number.isSafeInteger(a.campus_until) ||
    a.campus_until <= Date.now() / 1000
  )
    return false;
  if (a.campus_method === "in_person") return true;
  const email = claims.email?.toLowerCase();
  return (
    !!email &&
    /^[^@\s]+@[^@\s]+$/.test(email) &&
    a.campus_email === email &&
    a.campus_method === "confirmed_email" &&
    !!env.CIRCL_DOMAINS?.split(",").some(
      (d) => d.trim().toLowerCase() === email.split("@")[1],
    )
  );
}
