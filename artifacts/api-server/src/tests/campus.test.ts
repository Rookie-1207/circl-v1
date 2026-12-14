import { it, expect } from "vitest";
import { admitted } from "../lib/campus";
it("isolates two operator-approved cohorts even on a shared domain", () => {
  for (const campus of ["north", "south"]) {
    const env = {
      CIRCL_CAMPUS: campus,
      CIRCL_DOMAINS: "example.test",
      NODE_ENV: "production",
    } as NodeJS.ProcessEnv;
    const email = "a@example.test";
    const app_metadata = {
      campus,
      campus_method: "confirmed_email",
      campus_email: email,
      campus_until: Math.floor(Date.now() / 1000) + 600,
    };
    expect(admitted({ email, app_metadata }, env)).toBe(true);
    for (const patch of [
      { campus: campus === "north" ? "south" : "north" },
      { campus_until: 0 },
      { campus_email: "b@example.test" },
    ])
      expect(
        admitted({ email, app_metadata: { ...app_metadata, ...patch } }, env),
      ).toBe(false);
    expect(admitted({ email }, env)).toBe(false);
    expect(
      admitted({ email, app_metadata }, { ...env, CIRCL_CAMPUS: "" }),
    ).toBe(false);
  }
});
