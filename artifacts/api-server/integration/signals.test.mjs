// Run against an isolated local API with a disposable database and local test JWT secret.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

const base = process.env.CIRCL_TEST_API;
const secret = process.env.CIRCL_TEST_JWT_SECRET;

test(
  "temporary signals and contextual connection integrity",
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
      return {
        status: response.status,
        body: response.status === 204 ? null : await response.json(),
      };
    }

    const a = user("Signal Host"),
      b = user("Signal Visitor");
    const host = (await api(a, "/users/me")).body;
    await api(b, "/users/me");
    await api(a, "/preferences", "PATCH", { muted: [], discoverable: true });
    const now = Date.now(),
      draft = {
        category: "travel",
        party: "One person",
        note: "Day trip",
        starts: now,
        ends: now + 3600000,
        audience: "Campus",
        previous: null,
      };
    const find = async (data = {}) =>
      (
        await api(b, "/signals/search", "POST", { ...draft, ...data })
      ).body.filter((x) => x.owner === host.id);
    const post = async (data) =>
      (await api(a, "/signals", "POST", { ...draft, ...data })).body;
    const privatePost = await post({ audience: "Circle" });
    assert.equal((await find()).length, 0);
    const publicPost = await post({ previous: privatePost.id });
    assert.equal((await find()).length, 1);
    assert.equal((await find({ party: "Small group" })).length, 0);
    assert.equal((await find({ category: "coffee" })).length, 0);
    assert.equal(
      (await find({ starts: now + 3600000, ends: now + 7200000 })).length,
      0,
    );
    const request = (id) =>
      api(
        b,
        "/connections",
        "POST",
        { toUserId: host.id, action: "connect", signalId: id },
        null,
      );
    const race = await Promise.all([
      request(publicPost.id),
      request(publicPost.id),
    ]);
    assert.deepEqual(race.map((x) => x.status).sort(), [201, 409]);
    await api(a, "/signals/" + publicPost.id, "DELETE", null, 204);
    assert.equal((await find()).length, 0);
    assert.equal((await api(a, "/connections")).body.length, 0);
    assert.equal((await request(publicPost.id)).status, 409);
    for (const category of ["sports", "build"]) {
      const offer = await post({ category });
      assert.equal((await find({ category })).length, 1);
      const invitation = await request(offer.id);
      assert.equal(invitation.status, 201);
      const url = "/connections/" + invitation.body.id;
      await api(a, url, "DELETE", null, 409);
      await api(b, url, "DELETE", null, 204);
      assert.equal((await api(a, "/connections")).body.length, 0);
      await api(a, "/signals/" + offer.id, "DELETE", null, 204);
    }
    const brief = await post({ ends: Date.now() + 1500 });
    const stale = await request(brief.id);
    assert.equal(stale.status, 201);
    await new Promise((resolve) => setTimeout(resolve, 1650));
    assert.equal((await find()).length, 0);
    await api(
      a,
      "/connections/" + stale.body.id,
      "PATCH",
      {
        status: "accepted",
      },
      409,
    );
    assert.equal((await api(a, "/connections")).body.length, 0);
    const current = (await api(a, "/signals/me")).body.mine;
    const next = await post({ previous: current?.id ?? null });
    const connection = await request(next.id);
    await api(a, "/connections/" + connection.body.id, "PATCH", {
      status: "accepted",
    });
    await api(a, "/signals/" + next.id, "DELETE", null, 204);
    assert.equal((await api(a, "/connections")).body[0].status, "accepted");
    await post({ audience: "Circle" });
    assert.equal((await find()).length, 1);
    await api(b, "/users/" + host.id + "/block", "POST");
    assert.equal((await find()).length, 0);
    await api(a, "/signals", "POST", { ...draft, ends: now - 1 }, 400);
  },
);
