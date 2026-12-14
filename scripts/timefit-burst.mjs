// Run against an isolated local API with a disposable database and local test JWT secret.

import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

const base = process.env.CIRCL_TEST_API;
const secret = process.env.CIRCL_TEST_JWT_SECRET;

assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const issuer = process.env.CIRCL_TEST_ISSUER;
assert.ok(
  issuer,
  "Set CIRCL_TEST_ISSUER to the local API's expected test issuer",
);
function user(name) {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = {
    sub: randomUUID(),
    aud: "authenticated",
    iss: issuer,
    exp: Math.floor(Date.now() / 1000) + 86400,
    user_metadata: {
      name,
      discoverable: true,
      university: "Westbridge University",
    },
  };
  const parts = encode({ alg: "HS256" }) + "." + encode(claims);
  return (
    parts + "." + createHmac("sha256", secret).update(parts).digest("base64url")
  );
}
assert.equal(new URL(base).hostname, "127.0.0.1");
assert.equal(issuer, "https://placeholder.supabase.co/auth/v1");
assert.match(
  process.env.DATABASE_URL,
  /^postgres:\/\/[^/]*@127\.0\.0\.1:\d+\/\w+_test$/,
);
assert.equal(process.env.CIRCL_BURST, "isolated");
const ids = Array.from({ length: 1000 }, (_, i) => user("Synthetic " + i));
async function run(token, path) {
  const t = performance.now();
  try {
    const r = await fetch(base + "/api/" + path, {
      headers: { authorization: "Bearer " + token },
      signal: AbortSignal.timeout(30000),
    });
    await r.arrayBuffer();
    return { status: r.status, ms: performance.now() - t };
  } catch {
    return { status: 0, ms: performance.now() - t };
  }
}
for (let i = 0; i < ids.length; i += 20)
  assert.ok(
    (
      await Promise.all(ids.slice(i, i + 20).map((t) => run(t, "users/me")))
    ).every((r) => r.status === 200),
  );
for (const n of [100, 500, 1000]) {
  const path =
    "activities?finishBy=" + new Date(Date.now() + 3600000).toISOString();
  const batch = await Promise.all(ids.slice(0, n).map((t) => run(t, path)));
  const ok = batch.filter((x) => x.status === 200).sort((a, b) => a.ms - b.ms);
  console.log(
    "BURST",
    n,
    JSON.stringify(
      Object.fromEntries(
        [...new Set(batch.map((x) => x.status))].map((s) => [
          s,
          batch.filter((x) => x.status === s).length,
        ]),
      ),
    ),
    ...[0.5, 0.95, 0.99].map((p) =>
      Math.round(ok[Math.ceil(ok.length * p) - 1]?.ms),
    ),
  );
  await new Promise((r) => setTimeout(r, 1500));
}
