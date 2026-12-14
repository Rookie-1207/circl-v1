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
function user(name, campus) {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = {
    sub: randomUUID(),
    app_metadata: {
      campus,
      campus_method: "in_person",
      campus_until: Math.floor(Date.now() / 1000) + 3600,
    },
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
import { execFileSync } from "node:child_process";
const campus = process.env.CIRCL_CAMPUS;
assert.ok(["north", "south"].includes(campus));
assert.equal(issuer, "https://placeholder.supabase.co/auth/v1");
assert.match(
  process.env.DATABASE_URL,
  /^postgres:\/\/[^/]*@127\.0\.0\.1:\d+\/campus\d+_test$/,
);
const me = user("Student", campus),
  foreign = user("Other", campus === "north" ? "south" : "north");
async function get(token, path, code = 200) {
  const r = await fetch(base + "/api/" + path, {
    headers: { authorization: "Bearer " + token },
  });
  assert.equal(r.status, code, path);
  return r.json();
}
const host = await get(user("Host", campus), "users/me");
await get(me, "users/me");
for (const path of [
  "users/me",
  "users/" + host.id,
  "activities",
  "activities/1",
  "notifications",
  "connections",
  "conversations",
  "cases",
  "dashboard/stats",
])
  await get(foreign, path, 403);
assert.ok(Number.isInteger(host.id));
execFileSync("psql", [
  process.env.DATABASE_URL,
  "-v",
  "ON_ERROR_STOP=1",
  "-c",
  `insert into activities(host_user_id,category,title,location,scheduled_at,duration_minutes)
 select ${host.id},'study','Session '||n,'Hall',(date_trunc('day',now() at time zone 'UTC') at time zone 'UTC') + interval '47 hour' + n*interval '1 second',case when n<=201 then 480 else 15 end from generate_series(1,202) n`,
]);
assert.equal((await get(me, "activities")).length, 200);
const deadline = new Date(Date.now());
deadline.setUTCHours(48, 0, 0, 0);
assert.deepEqual(
  (await get(me, "activities?finishBy=" + deadline.toISOString())).map(
    (p) => p.title,
  ),
  ["Session 202"],
);
console.log("PASS", campus, "isolated routes and interval beyond row 200");
const photo = await fetch(base + "/api/users/me", {
  method: "PATCH",
  headers: {
    authorization: "Bearer " + me,
    "content-type": "application/json",
  },
  body: JSON.stringify({ avatarUrl: "https://example.invalid/avatar.png" }),
});
assert.equal(photo.status, 403);
for (let i = 0; i < 16; i++) {
  const r = await fetch(base + "/api/connections", {
    method: "POST",
    headers: {
      authorization: "Bearer " + me,
      "content-type": "application/json",
    },
    body: "{}",
  });
  assert.equal(r.status, i === 15 ? 429 : 400);
}
await get(me, "users/me");
console.log("PASS disabled photos and bounded invitation attempts");
