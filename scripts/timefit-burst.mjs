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
async function run(token, path, body) {
  const t = performance.now();
  try {
    const r = await fetch(base + "/api/" + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        "Content-Type": "application/json",
        authorization: "Bearer " + token,
      },
      signal: AbortSignal.timeout(30000),
    });
    const data = await r.json();
    return { id: data.id, status: r.status, ms: performance.now() - t };
  } catch (e) {
    return { status: e.cause?.code ?? "transport", ms: performance.now() - t };
  }
}
for (let i = 0; i < ids.length; i += 20)
  assert.ok(
    (
      await Promise.all(ids.slice(i, i + 20).map((t) => run(t, "users/me")))
    ).every((r) => r.status === 200),
  );
for (const n of [100, 500, 1000, -1000]) {
  const path =
    "activities?finishBy=" + new Date(Date.now() + 3600000).toISOString();
  const began = performance.now();
  const pool = n === -1000;
  const jobs = ids.slice(0, Math.abs(n));
  const batch = pool
    ? (
        await Promise.all(
          Array.from({ length: 64 }, async () => {
            const out = [];
            while (jobs.length) {
              const x = await run(jobs.pop(), path);
              out.push({ ...x, ms: performance.now() - began });
            }
            return out;
          }),
        )
      ).flat()
    : await Promise.all(jobs.map((t) => run(t, path)));
  const failed = batch
    .filter((x) => x.status !== 200)
    .sort((a, b) => a.ms - b.ms);
  if (failed.length)
    console.log(
      "FAILED",
      failed.length,
      ...[0.5, 0.95, 0.99].map((p) =>
        Math.round(failed[Math.ceil(failed.length * p) - 1].ms),
      ),
    );

  console.log(
    "STATS",
    pool ? "1000 pooled" : n,
    Math.round((batch.length * 1000) / (performance.now() - began)),
    "req/s",
  );
  const ok = batch.filter((x) => x.status === 200).sort((a, b) => a.ms - b.ms);
  console.log(
    "BURST",
    pool ? "1000 pooled" : n,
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

// Separate experiment. Count the first failures even when a retry recovers.
const path =
  "activities?finishBy=" + new Date(Date.now() + 3600000).toISOString();
let retries = 0;
const began = performance.now();
const recovered = await Promise.all(
  ids.map(async (token) => {
    let result = await run(token, path);
    if (typeof result.status === "string") {
      retries++;
      await new Promise((resolve) =>
        setTimeout(resolve, 250 + Math.random() * 750),
      );
      result = await run(token, path);
    }
    return { ...result, ms: performance.now() - began };
  }),
);
const ok = recovered
  .filter((r) => r.status === 200)
  .sort((a, b) => a.ms - b.ms);
console.log(
  "RECOVERY",
  retries,
  ok.length,
  ...[0.5, 0.95, 0.99].map((p) =>
    Math.round(ok[Math.ceil(ok.length * p) - 1].ms),
  ),
);
const plan = await run(ids[0], "activities", {
  title: "Benchmark",
  location: "Hall",
  category: "study",
  instant: true,
  maxParticipants: 50,
  scheduledAt: new Date(Date.now() + 86400000).toISOString(),
  durationMinutes: 20,
});
assert.equal(plan.status, 201);
const samples = [];
const start = performance.now();
for (let i = 1; i <= 40; i++) {
  const batch = await Promise.all([
    run(ids[i], "activities/" + plan.id + "/join", {}),
    ...ids
      .slice(50, 99)
      .map((token, j) =>
        run(
          token,
          ["users/me", "notifications", "activities", "dashboard/stats"][j % 4],
        ),
      ),
  ]);
  samples.push(...batch);
  await new Promise((r) => setTimeout(r, 500));
}
const elapsed = (performance.now() - start) / 1000;
const successes = samples
  .filter((x) => [200, 201].includes(x.status))
  .sort((a, b) => a.ms - b.ms);
console.log(
  "MIXED",
  elapsed,
  samples.length,
  successes.length,
  ...[0.5, 0.95, 0.99].map((p) =>
    Math.round(successes[Math.ceil(successes.length * p) - 1]?.ms),
  ),
);
