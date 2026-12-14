// Cut only this synthetic API's loopback link. Never stop or reconfigure PostgreSQL.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, connect } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
test(
  "API survives idle database disconnect and recovers readiness without a restart",
  { timeout: 20000 },
  async () => {
    const db = new URL(process.env.DATABASE_URL);
    assert.ok(
      ["localhost", "127.0.0.1"].includes(db.hostname) &&
        db.pathname.endsWith("_test") &&
        !db.search,
    );
    const dbPort = Number(db.port || 5432);
    const sockets = new Set();
    let online = true;
    const link = createServer((client) => {
      if (!online) {
        client.destroy();
        return;
      }
      const upstream = connect(dbPort, "127.0.0.1");
      for (const socket of [client, upstream]) {
        sockets.add(socket);
        socket.on("error", () => socket.destroy());
        socket.once("close", () => {
          sockets.delete(socket);
          client.destroy();
          upstream.destroy();
        });
      }
      client.pipe(upstream).pipe(client);
    });
    link.listen(0, "127.0.0.1");
    await once(link, "listening");
    db.hostname = "127.0.0.1";
    db.port = String(link.address().port);
    const port = Number(process.env.PORT) + 2;
    const api = spawn(
      process.execPath,
      ["artifacts/api-server/dist/index.mjs"],
      {
        env: {
          ...process.env,
          DATABASE_URL: db.href,
          NODE_ENV: "test",
          PORT: String(port),
        },
        stdio: "ignore",
      },
    );
    const done = once(api, "exit");
    const read = (path) =>
      fetch("http://127.0.0.1:" + port + path, {
        signal: AbortSignal.timeout(2500),
      });
    async function ready() {
      for (let i = 0; i < 40; i++) {
        assert.equal(api.exitCode, null);
        try {
          if ((await read("/api/readyz")).status === 200) return;
        } catch {}
        await wait(100);
      }
      assert.fail("Readiness did not recover");
    }
    try {
      await ready();
      online = false;
      for (const socket of sockets) socket.destroy();
      await wait(150);
      const unavailable = await read("/api/readyz");
      assert.equal(unavailable.status, 503);
      assert.deepEqual(await unavailable.json(), { status: "unavailable" });
      assert.equal((await read("/healthz")).status, 200);
      online = true;
      await ready();
    } finally {
      api.kill("SIGTERM");
      for (const socket of sockets) socket.destroy();
      link.close();
      const [code] = await done;
      assert.equal(code, 0);
    }
  },
);
