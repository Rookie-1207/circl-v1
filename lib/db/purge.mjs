// Standalone maintenance command for deployments sharing the Supabase database.
// No background deletion runs in the web process.
import pg from "pg";
import { pathToFileURL } from "node:url";

export async function purge(client, apply = false) {
  await client.query("BEGIN");
  try {
    const { rows } = await client.query(`
      SELECT id,supabase_user_id FROM public.users
      WHERE deleted_at IS NOT NULL AND scheduled_deletion_at <= now()
        AND deleted_at <= now() - interval '30 days'
      ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED`);
    if (apply && rows.length) {
      const ids = rows.map((r) => r.id);
      const subjects = rows.map((r) => r.supabase_user_id);
      // Require each account to belong to the local Auth schema. Any mismatch
      // aborts the batch, including deployments with separate databases.
      const removed = await client.query(
        "DELETE FROM auth.users WHERE id=ANY($1::uuid[])",
        [subjects],
      );
      if (removed.rowCount !== ids.length)
        throw Error("Auth identities do not match. Batch cancelled.");
      await client.query(
        "DELETE FROM public.notifications WHERE actor_id=ANY($1::int[])",
        [ids],
      );
      await client.query(
        `UPDATE public.activities a SET status='open'
        WHERE status='full' AND scheduled_at>now() AND EXISTS
        (SELECT 1 FROM public.activity_participants p WHERE p.activity_id=a.id
         AND p.user_id=ANY($1::int[]) AND p.status='accepted')`,
        [ids],
      );
      await client.query("DELETE FROM public.users WHERE id=ANY($1::int[])", [
        ids,
      ]);
    }
    await client.query(apply ? "COMMIT" : "ROLLBACK");
    return rows.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
  const apply = process.argv.length === 3 && process.argv[2] === "--apply";
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    console.log(apply ? "Removed" : "Eligible", await purge(client, apply));
  } finally {
    await client.end();
  }
}
