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
assert.equal(new URL(base).protocol, "http:");
const students = Array.from({ length: 30 }, (_, i) => user("Fixture " + i));
const calls = [];
async function request(i, path, body) {
  const started = performance.now();
  let status = 0;
  try {
    const response = await fetch(base + "/api/" + path, {
      headers: {
        Authorization: "Bearer " + students[i],
        "Content-Type": "application/json",
      },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    });
    status = response.status;
    return await response.json();
  } catch {
    status = 0;
    return {};
  } finally {
    calls.push({ status, ms: performance.now() - started });
  }
}
const begin = performance.now();
await Promise.all(students.map((_, i) => request(i, "users/me")));
const plan = await request(0, "activities", {
  title: "Test drop-in",
  location: "Lab",
  category: "study",
  scheduledAt: new Date(Date.now() + 1800000).toISOString(),
  durationMinutes: 20,
  maxParticipants: 29,
  instant: true,
});
assert.ok(plan.id);
const join = "activities/" + plan.id + "/join";
await Promise.all(students.slice(1).map((_, i) => request(i + 1, join, {})));
await request(1, join, {});
for (let round = 0; round < 60; round++) {
  const paths = [
    "notifications",
    "activities?finishBy=" + new Date(Date.now() + 3600000).toISOString(),
    "dashboard/stats",
    "activities?mine=true",
    "conversations",
  ];
  await Promise.all(
    students.map((_, i) => request(i, paths[(i + round) % paths.length])),
  );
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
const roster = await request(0, "activities/" + plan.id);
const alerts = await request(0, "notifications");
const seconds = (performance.now() - begin) / 1000;
const ok = calls.filter((c) => c.status >= 200 && c.status < 300);
function stats(rows) {
  rows.sort((a, b) => a.ms - b.ms);
  return [0.5, 0.95, 0.99].map((p) =>
    rows[Math.ceil(p * rows.length) - 1]?.ms.toFixed(1),
  );
}
const failed = calls.filter((x) => !ok.includes(x));
console.log(
  "PILOT",
  JSON.stringify({
    seconds,
    rps: calls.length / seconds,
    count: calls.length,
    failed: failed.length,
    errors: failed.map((x) => x.status),
    okMs: stats(ok),
    failedMs: stats(failed),
    seats: roster.participantCount,
    alerts: alerts.length,
  }),
);
assert.equal(failed.length, 0);
assert.equal(roster.participantCount, 29);
assert.equal(alerts.filter((a) => a.activityId === plan.id).length, 29);
