import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { purge } from "./purge.mjs";

test("a dry run preserves the account, a missing identity rolls back and only an expired account is removed", async () => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.pathname.endsWith("_test") &&
      !url.search,
  );
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  const subject = randomUUID();
  try {
    await client.query("CREATE SCHEMA auth");
    try {
      await client.query("CREATE TABLE auth.users(id uuid PRIMARY KEY)");
      await client.query(
        `INSERT INTO public.users(name,university,supabase_user_id,deleted_at,scheduled_deletion_at)
        VALUES ('Expired','Test',$1,now()-interval '31 days',now()-interval '1 day')`,
        [subject],
      );
      assert.equal(await purge(client), 1);
      await assert.rejects(purge(client, true), /do not match/);
      assert.equal(await purge(client), 1);
      await client.query("INSERT INTO auth.users VALUES ($1)", [subject]);
      assert.equal(await purge(client, true), 1);
      assert.equal(await purge(client), 0);
      assert.ok(
        (
          await client.query(
            "SELECT id FROM public.users WHERE scheduled_deletion_at>now()",
          )
        ).rowCount > 0,
      );
    } finally {
      await client.query("DROP TABLE IF EXISTS auth.users");
      await client.query("DROP SCHEMA auth");
    }
  } finally {
    await client.end();
  }
});
