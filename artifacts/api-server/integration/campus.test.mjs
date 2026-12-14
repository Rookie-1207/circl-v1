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
    function user(name, lifetime = 600, age = 0, sub = randomUUID()) {
      const encode = (value) =>
        Buffer.from(JSON.stringify(value)).toString("base64url");
      const claims = {
        amr:
          age === null
            ? undefined
            : [
                {
                  method: "password",
                  timestamp: Math.floor(Date.now() / 1000) - age,
                },
              ],
        sub,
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
    await api(
      user("Missing", 600, null),
      "/users/me",
      "DELETE",
      undefined,
      403,
    );
    await api(user("Stale", 600, 600), "/users/me", "DELETE", undefined, 403);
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
    const directory = "/users?search=" + encodeURIComponent(other.name);
    assert.deepEqual(await call(a, directory), []);
    assert.deepEqual((await call(a, "/users/" + other.id)).interests, []);
    await call(b, "/preferences", "PATCH", { muted: [], discoverable: true });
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
    assert.equal((await call(b, "/preferences")).discoverable, true);
    await call(b, "/preferences", "PATCH", {
      muted: ["message"],
      discoverable: false,
    });
    assert.deepEqual((await call(a, "/users/" + other.id)).interests, [
      "chess",
    ]);
    const [conv] = await call(a, "/conversations");
    const p = "/conversations/" + conv.id + "/messages";
    await call(a, p, "POST", { content: "Hi" }, 201);
    assert.equal((await call(b, p))[0].content, "Hi");
    for (let i = 1; i <= 50; i++)
      await call(a, p, "POST", { content: "Message " + i }, 201);
    await api(
      user("Stale export", 600, 600),
      "/users/me/export",
      "GET",
      undefined,
      403,
    );
    assert.equal((await call(a, "/users/me/export")).sent.length, 51);
    assert.equal((await call(b, "/users/me/export")).sent, null);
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
    const event = await call(
      b,
      "/activities",
      "POST",
      {
        title: "Lab partners",
        category: "study",
        location: "Library",
        scheduledAt: new Date(Date.now() + 7200000).toISOString(),
        maxParticipants: 2,
      },
      201,
    );
    const route = "/activities/" + event.id;
    for (const person of [a, third]) {
      await call(person, route + "/join", "POST", undefined, 201);
      const [request] = (await call(b, route)).requests;
      await call(b, route + "/participants/" + request.id, "PATCH", {
        status: "accepted",
      });
    }
    assert.equal((await call(b, route)).status, "full");
    const stranger = user("Fourth");
    await call(stranger, "/users/me");
    const shared = await call(
      stranger,
      "/activities",
      "POST",
      {
        title: "Open table",
        category: "study",
        location: "Hall",
        maxParticipants: 5,
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
      },
      201,
    );
    const sharedPath = "/activities/" + shared.id;
    await call(a, sharedPath + "/join", "POST", undefined, 201);
    await call(
      stranger,
      sharedPath +
        "/participants/" +
        (await call(stranger, sharedPath)).requests[0].id,
      "PATCH",
      { status: "accepted" },
    );
    await call(a, "/users/" + recipient.id + "/block", "POST");
    await call(third, sharedPath + "/join", "POST", undefined, 409);
    await call(a, "/users/" + recipient.id + "/block", "DELETE");
    await call(third, sharedPath + "/join", "POST", undefined, 201);
    await call(
      stranger,
      sharedPath +
        "/participants/" +
        (await call(stranger, sharedPath)).requests[0].id,
      "PATCH",
      { status: "accepted" },
    );
    assert.equal((await call(stranger, sharedPath)).participantCount, 2);
    await call(a, "/users/" + recipient.id + "/block", "POST");
    assert.equal((await call(stranger, sharedPath)).participantCount, 1);
    assert.equal(
      (await call(third, sharedPath)).userParticipantStatus,
      "accepted",
    );
    await call(a, "/users/" + recipient.id + "/block", "DELETE");
    await call(a, p, "POST", { content: "See you" }, 201);
    assert.equal((await call(b, "/dashboard/stats")).newMessages, 1);
    await call(a, "/users/me", "DELETE");
    assert.equal((await call(b, "/dashboard/stats")).newMessages, 0);
    await call(b, p, "GET", undefined, 404);
    await call(b, p, "POST", { content: "Still there?" }, 403);
    const afterDelete = await call(b, route);
    await call(b, "/users/" + recipient.id + "/block", "POST");
    const afterBlock = await call(b, route);
    const subject = randomUUID();
    const guest = user("Dana"),
      peer = user("Eli", 600, 0, subject);
    const dana = await call(guest, "/users/me");
    const eli = await call(peer, "/users/me");
    await call(
      guest,
      "/connections",
      "POST",
      { action: "pass", toUserId: eli.id },
      201,
    );
    const visiblePasses = (await call(peer, "/connections")).length;
    const reverse = await api(
      peer,
      "/connections",
      "POST",
      { action: "connect", toUserId: dana.id },
      null,
    );
    assert.deepEqual(
      [
        afterDelete.status,
        afterDelete.roster.length,
        afterBlock.participantCount,
        visiblePasses,
        reverse.status,
      ],
      ["open", 1, 0, 0, 201],
    );
    await call(third, route, "GET", undefined, 404);
    await call(b, "/users/" + recipient.id + "/block", "DELETE");
    assert.equal((await call(b, route)).participantCount, 0);
    await call(third, route + "/join", "POST", undefined, 201);
    await call(guest, route + "/join", "POST", undefined, 201);
    await call(guest, "/preferences", "PATCH", { muted: ["activity"] });
    await call(b, "/users/me", "DELETE");
    await call(third, route, "GET", undefined, 404);
    const cancelled = (n) =>
      n.message === "Lab partners was cancelled by the host";
    assert.equal(
      (await call(third, "/notifications")).find(cancelled).actorId,
      null,
    );
    assert.equal((await call(guest, "/notifications")).some(cancelled), false);
    const mod = user(
      "Reviewer",
      600,
      0,
      process.env.CIRCL_MODERATORS.split(",")[0],
    );
    const report = await call(
      guest,
      "/reports",
      "POST",
      { targetType: "user", targetId: eli.id, reason: "Test case" },
      201,
    );
    const path = "/cases/" + report.id;
    const decide = (who, state, status = 200) =>
      call(who, path, "POST", { state, note: "test decision" }, status);
    await decide(guest, "review", 403);
    const hold = await call(
      guest,
      "/activities",
      "POST",
      {
        title: "Tutoring",
        location: "Library",
        category: "study",
        scheduledAt: new Date(Date.now() + 36000000).toISOString(),
      },
      201,
    );
    const admission = "/activities/" + hold.id;
    await call(peer, admission + "/join", "POST", undefined, 201);
    const pendingPath =
      admission +
      "/participants/" +
      (await call(guest, admission)).requests[0].id;
    await decide(mod, "urgent");
    await decide(mod, "restricted");
    assert.equal((await call(peer, "/cases")).rows[0].description, undefined);
    await call(peer, "/activities", "POST", {}, 403);
    await call(user("Eli", 1200, 1, subject), "/activities", "POST", {}, 403);
    await call(guest, pendingPath, "PATCH", { status: "accepted" }, 409);
    await call(
      guest,
      "/connections/" + reverse.body.id,
      "PATCH",
      { status: "accepted" },
      409,
    );
    await call(mod, "/cases?page=-1", "GET", undefined, 400);
    await decide(peer, "appealed");
    await decide(mod, "lifted", 403);
    await decide(
      user("Appeals", 600, 0, process.env.CIRCL_MODERATORS.split(",")[1]),
      "lifted",
    );
    assert.equal(
      (await call(mod, "/cases")).rows.find((r) => r.id === report.id).history
        .length,
      4,
    );
    await call(guest, pendingPath, "PATCH", { status: "accepted" });
    await call(guest, "/connections/" + reverse.body.id, "PATCH", {
      status: "accepted",
    });
    const start = Date.now() + 3600000;
    const exact = await call(
      peer,
      "/activities",
      "POST",
      {
        title: "Exact fit",
        category: "study",
        scheduledAt: new Date(start).toISOString(),
        durationMinutes: 30,
        location: "Hall",
      },
      201,
    );
    const fits = async (ms) =>
      (
        await call(guest, "/activities?finishBy=" + new Date(ms).toISOString())
      ).some((x) => x.id === exact.id);
    assert.equal(await fits(start + 1800000), true);
    assert.equal(await fits(start + 1799999), false);
    const drop = {
      title: "Drop in",
      category: "study",
      location: "Hall",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      durationMinutes: 20,
      instant: true,
    };
    const hosts = [guest, peer];
    const plans = await Promise.all(
      hosts.map((t) => call(t, "/activities", "POST", drop, 201)),
    );
    const paths = plans.map((p) => "/activities/" + p.id + "/join");
    const race = await Promise.all(
      paths.map((p) => api(third, p, "POST", undefined, null)),
    );
    assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
    const winner = race.findIndex((r) => r.status === 201);
    assert.equal((await call(third, paths[winner], "POST")).status, "accepted");
    await call(third, "/activities", "POST", drop, 409);
    await call(hosts[winner], paths[winner].replace("/join", ""), "DELETE");
    await call(third, paths[1 - winner], "POST", undefined, 201);
  },
);
