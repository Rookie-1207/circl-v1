// Run against an isolated local API with a disposable database and local test JWT secret.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

const base = process.env.CIRCL_TEST_API;
const secret = process.env.CIRCL_TEST_JWT_SECRET;

test(
  "profile, discovery, connections, chat history and notification preferences",
  { skip: !base || !secret },
  async () => {
    assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
    const issuer = process.env.CIRCL_TEST_ISSUER;
    assert.ok(
      issuer,
      "Set CIRCL_TEST_ISSUER to the local API's expected test issuer",
    );
    function user(name, lifetime = 600) {
      const encode = (value) =>
        Buffer.from(JSON.stringify(value)).toString("base64url");
      const claims = {
        sub: randomUUID(),
        aud: "authenticated",
        iss: issuer,
        exp: Math.floor(Date.now() / 1000) + lifetime,
        user_metadata: { name },
      };
      const parts = encode({ alg: "HS256" }) + "." + encode(claims);
      return (
        parts +
        "." +
        createHmac("sha256", secret).update(parts).digest("base64url")
      );
    }
    async function api(token, path, method = "GET", data, expected = 200) {
      const response = await fetch(base + "/api" + path, {
        method,
        headers: {
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        body: data && JSON.stringify(data),
      });
      assert.match(response.headers.get("cache-control"), /no-store/);
      if (expected !== null)
        assert.equal(response.status, expected, method + " " + path);
      return { status: response.status, body: await response.json() };
    }
    const a = user("Alpha"),
      b = user("Beta");
    async function call(t, path, m, data, code) {
      const { body } = await api(t, path, m, data, code);
      return body;
    }
    await call(user("Expired", -3600), "/users/me", "GET", undefined, 401);
    await call(a, "/users/me", "PATCH", { bio: "Audit", interests: ["Chess"] });
    assert.equal(
      (await call(a, "/users/me", "PATCH", { department: "CS" })).bio,
      "Audit",
    );
    assert.equal((await call(a, "/users/me", "PATCH", { bio: "" })).bio, null);
    const other = await call(b, "/users/me", "PATCH", {
      name: "Beta " + randomUUID(),
      section: "B",
      studentType: "hostel",
      interests: ["chess"],
    });
    assert.equal(
      (await call(a, "/users?search=" + encodeURIComponent(other.name)))[0]
        .compatibilityScore,
      45,
    );
    assert.equal(other.section, "B");
    const publicUser = await call(a, "/users/" + other.id);
    assert.equal(publicUser.section, null);
    assert.equal(publicUser.studentType, null);
    assert.equal(publicUser.supabaseUserId, undefined);
    const c = await call(
      a,
      "/connections",
      "POST",
      { action: "connect", toUserId: other.id },
      201,
    );
    const [alert] = await call(b, "/notifications");
    assert.equal(alert.type, "connection_request");
    await call(
      a,
      "/notifications/" + alert.id + "/read",
      "PATCH",
      undefined,
      404,
    );
    await call(a, "/connections/" + c.id, "PATCH", { status: "accepted" }, 409);
    await call(
      a,
      "/connections",
      "POST",
      { action: "connect", toUserId: other.id },
      409,
    );
    await call(b, "/connections/" + c.id, "PATCH", { status: "accepted" });
    await call(b, "/connections/" + c.id, "PATCH", { status: "accepted" });
    await call(b, "/connections/" + c.id, "PATCH", { status: "rejected" }, 409);
    assert.equal((await call(a, "/notifications")).length, 1);
    await call(b, "/preferences", "PATCH", { muted: ["message"] });
    assert.deepEqual((await call(b, "/preferences")).muted, ["message"]);
    const [conv] = await call(a, "/conversations");
    const p = "/conversations/" + conv.id + "/messages";
    await call(a, p, "POST", { content: "Hi" }, 201);
    assert.equal((await call(b, p))[0].content, "Hi");
    for (let i = 1; i <= 50; i++)
      await call(a, p, "POST", { content: "Message " + i }, 201);
    const latest = await call(b, p);
    assert.equal(latest.length, 50);
    assert.equal(latest.at(-1).content, "Message 50");
    assert.equal(
      (await call(b, p + "?before=" + latest[0].id))[0].content,
      "Hi",
    );
    assert.equal((await call(b, "/notifications")).length, 1);
    assert.equal(
      (await call(b, "/conversations"))[0].lastMessage,
      "Message 50",
    );
    await call(b, "/notifications/read-all", "PATCH");
    assert.equal((await call(b, "/notifications"))[0].isRead, true);
    assert.equal((await call(a, "/notifications/read", "DELETE")).count, 0);
    assert.equal((await call(b, "/notifications/read", "DELETE")).count, 1);
    assert.deepEqual(await call(b, "/notifications"), []);
    const [accepted] = await call(a, "/notifications");
    assert.equal(accepted.isRead, false);
    await call(a, "/dashboard/stats");
    await call(a, "/users/" + other.id + "/block", "POST");
    assert.equal((await call(a, "/users/me/blocks")).length, 1);
    assert.equal((await call(b, "/connections")).length, 0);
    assert.deepEqual(await call(a, "/notifications"), []);
    await call(
      a,
      "/notifications/" + accepted.id + "/read",
      "PATCH",
      undefined,
      404,
    );
    for (const person of [a, b]) {
      assert.deepEqual(await call(person, "/conversations"), []);
      await call(person, p, "GET", undefined, 404);
      await call(person, p, "POST", { content: "Blocked" }, 403);
    }
    await call(a, "/users/" + other.id, "GET", undefined, 404);
    await call(
      a,
      "/connections",
      "POST",
      { action: "connect", toUserId: other.id },
      404,
    );
    await call(a, "/users/" + other.id + "/block", "DELETE");
    assert.equal((await call(b, "/connections")).length, 1);
    const third = user("Gamma");
    const recipient = await call(third, "/users/me");
    const pending = await call(
      a,
      "/connections",
      "POST",
      { action: "connect", toUserId: recipient.id },
      201,
    );
    await call(third, "/connections/" + pending.id, "PATCH", {
      status: "rejected",
    });
    assert.deepEqual(await call(third, "/conversations"), []);
    await call(a, "/users/me", "DELETE");
  },
);
