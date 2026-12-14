import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import pg from "pg";

test("startup recovers pending requests and never duplicates expiry alerts", async () => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.pathname.endsWith("_test") &&
      !url.search,
  );
  const db = new pg.Client({ connectionString: url.href });
  await db.connect();
  try {
    const { rows: people } = await db.query(
      "insert into users(name,university) select 'Expiry '||n,'Test' from generate_series(1,5) n returning id",
    );
    const [host, guest, muted, blocked, accepted] = people.map((p) => p.id);
    await db.query(
      "update users set muted_notifications=ARRAY['activity'] where id=$1",
      [muted],
    );
    await db.query(
      "insert into user_blocks(blocker_id,blocked_id) values($1,$2)",
      [host, blocked],
    );
    const ids = [];
    for (const [status, delay] of [
      ["open", -5],
      ["open", 60],
      ["cancelled", 60],
    ]) {
      const {
        rows: [plan],
      } = await db.query(
        "insert into activities(host_user_id,title,location,category,status,scheduled_at) values($1,'Expiry fixture','Hall','study',$2,now()+$3*interval '1 minute') returning id",
        [host, status, delay],
      );
      ids.push(plan.id);
      await db.query(
        "insert into activity_participants(activity_id,user_id,status) select $1,n,case when n=$2 then 'accepted' else 'pending' end from unnest($3::int[]) as n",
        [plan.id, accepted, [guest, muted, blocked, accepted]],
      );
    }
    for (let run = 0; run < 2; run++) {
      if (run)
        await db.query(
          "update activity_participants set status='pending' where activity_id=$1 and user_id=$2",
          [ids[0], muted],
        );
      const child = spawn(
        process.execPath,
        ["artifacts/api-server/dist/index.mjs"],
        {
          env: {
            ...process.env,
            PORT: String(Number(process.env.PORT) + 1),
            NODE_ENV: "test",
          },
          stdio: "ignore",
        },
      );
      try {
        for (let i = 0; i < 100; i++) {
          await wait(80);
          assert.equal(child.exitCode, null);
          const { rowCount } = await db.query(
            "select 1 from activity_participants where activity_id=$1 and status='expired'",
            [ids[0]],
          );
          if (rowCount === 3) break;
        }
        assert.equal(
          (
            await db.query(
              "select 1 from activity_participants where activity_id=$1 and status='expired'",
              [ids[0]],
            )
          ).rowCount,
          3,
        );
        const { rows } = await db.query(
          "select activity_id,status from activity_participants where user_id=$1 order by activity_id",
          [guest],
        );
        assert.deepEqual(
          rows.map((r) => r.status),
          ["expired", "pending", "cancelled"],
        );
        assert.equal(
          (
            await db.query(
              "select 1 from activity_participants where user_id=$1 and status='accepted'",
              [accepted],
            )
          ).rowCount,
          3,
        );
        assert.deepEqual(
          (
            await db.query(
              "select user_id from notifications where user_id=any($1::int[]) and type='expired'",
              [[guest, muted, blocked, accepted]],
            )
          ).rows,
          [{ user_id: guest }],
        );
      } finally {
        if (child.exitCode === null) {
          const done = once(child, "exit");
          child.kill("SIGTERM");
          await done;
        }
      }
    }
  } finally {
    await db.end();
  }
});
