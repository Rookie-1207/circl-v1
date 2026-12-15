// Run against an isolated local API with a disposable database and local test JWT secret.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

const base = process.env.CIRCL_TEST_API;
const secret = process.env.CIRCL_TEST_JWT_SECRET;

test(
  "host decisions, roster privacy and concurrent approvals",
  { skip: !base || !secret },
  async () => {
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
        exp: Math.floor(Date.now() / 1000) + 600,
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
      const response = await fetch(base + "/api/activities" + path, {
        method,
        headers: {
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        body: data && JSON.stringify(data),
      });
      if (expected !== null)
        assert.equal(response.status, expected, method + " " + path);
      return { status: response.status, body: await response.json() };
    }
    const host = user("Host");
    const players = ["First", "Second", "Third", "Fourth"].map(user);
    const create = {
      title: "Saturday badminton",
      category: "badminton",
      location: "Campus court",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      latitude: 12,
      longitude: 77,
      durationMinutes: 20,
      maxParticipants: 2,
    };
    const single = (
      await api(
        host,
        "",
        "POST",
        {
          ...create,
          maxParticipants: 1,
          instant: true,
          scheduledAt: new Date(Date.now() + 172800000).toISOString(),
        },
        201,
      )
    ).body;
    const joins = await Promise.all(
      players
        .slice(0, 2)
        .map((t) => api(t, "/" + single.id + "/join", "POST", undefined, null)),
    );
    assert.equal(joins.filter((r) => r.status === 201).length, 1);
    assert.equal((await api(host, "/" + single.id)).body.participantCount, 1);
    const { body: activity } = await api(host, "", "POST", create, 201);
    assert.equal(activity.durationMinutes, 20);
    await api(host, "", "POST", { ...create, durationMinutes: -5 }, 400);
    const path = "/" + activity.id;
    assert.equal((await api(host, path)).body.durationMinutes, 20);
    for (const player of players)
      await api(player, path + "/join", "POST", undefined, 201);
    const {
      body: { requests },
    } = await api(host, path);
    assert.equal(requests.length, 4);
    const pendingDetail = (await api(players[0], path)).body;
    const pendingList = (await api(players[0], "?lat=12&lng=77")).body.find(
      (p) => p.id === activity.id,
    );
    for (const plan of [pendingDetail, pendingList]) {
      assert.equal(plan.location, "Location after joining");
      assert.deepEqual(
        [plan.latitude, plan.longitude, plan.distanceKm],
        [null, null, null],
      );
    }
    assert.deepEqual((await api(players[0], path)).body.requests, []);
    const decide = (token, index, status, expected) =>
      api(
        token,
        path + "/participants/" + requests[index].id,
        "PATCH",
        { status },
        expected,
      );
    await decide(players[0], 0, "accepted", 403);
    await decide(host, 3, "rejected", 200);
    assert.equal(
      (await api(players[3], path)).body.userParticipantStatus,
      "rejected",
    );
    await decide(host, 0, "accepted", 200);
    await decide(host, 0, "accepted", 200);
    const results = await Promise.all(
      [1, 2].map((index) => decide(host, index, "accepted", null)),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const confirmed = (await api(players[0], path)).body;
    assert.equal(confirmed.location, create.location);
    assert.equal(confirmed.latitude, 12);
    assert.equal(confirmed.status, "full");
    assert.equal(confirmed.roster.length, 2);
    assert.deepEqual(confirmed.requests, []);
    assert.deepEqual(confirmed.roster, (await api(host, path)).body.roster);
    assert.ok(
      (await api(players[0], "")).body.some((a) => a.id === activity.id),
    );
    assert.deepEqual((await api(players[3], path)).body.roster, []);

    await api(players[0], path + "/join", "DELETE");
    assert.equal((await api(host, path)).body.status, "open");
    assert.equal((await api(players[0], path)).body.latitude, null);
    const waiting = results.findIndex((r) => r.status === 409) + 1;
    await api(players[waiting], path + "/join", "DELETE");
    assert.equal((await api(host, path)).body.requests.length, 0);
    await api(host, path, "DELETE");
    assert.equal(
      (await api(host, "?mine=true")).body.some((a) => a.id === activity.id),
      false,
    );
    // Either transaction may win. Once cancellation commits, no retry may book.
    const instant = await api(
      host,
      "",
      "POST",
      { ...create, instant: true },
      201,
    );
    const racePath = "/" + instant.body.id;
    const [joining, cancelling] = await Promise.all([
      api(players[0], racePath + "/join", "POST", undefined, null),
      api(host, racePath, "DELETE"),
    ]);
    assert.equal(cancelling.status, 200);
    assert.ok([201, 400, 409].includes(joining.status));
    await api(players[0], racePath + "/join", "POST", undefined, 400);
    assert.equal(
      (await api(host, "?mine=true")).body.some(
        (a) => a.id === instant.body.id,
      ),
      false,
    );
    await api(players[0], "", "POST", create, 201);
  },
);
