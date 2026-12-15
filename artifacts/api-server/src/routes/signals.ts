import { Router, type IRouter } from "express";
import { db, signalsTable as signals, usersTable } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { restricted } from "../lib/restrictions";
const router: IRouter = Router();
const criteria = z.object({
  category: z.enum([
    "coffee",
    "out",
    "travel",
    "movies",
    "sports",
    "gym",
    "study",
    "hang",
    "shopping",
    "build",
    "events",
    "custom",
  ]),
  party: z.enum(["One person", "Small group", "Either"]),
  starts: z.coerce.date(),
  ends: z.coerce.date(),
});
const posting = criteria.extend({
  note: z.string().trim().max(140),
  audience: z.enum(["Campus", "Circle"]),
  previous: z.number().int().positive().nullable(),
});
function valid({ starts, ends }: z.infer<typeof criteria>) {
  return (
    +starts < +ends &&
    +ends > Date.now() &&
    +starts > Date.now() - 86400000 &&
    +ends <= Date.now() + 31 * 86400000
  );
}
export function visible(viewer: number) {
  return sql`s.ends>now() and u.deleted_at is null and u.discoverable and s.owner<> ${viewer}
 and not exists(select 1 from reports r where r.subject_id=u.id and r.status in ('restricted','appealed','upheld'))
 and not exists(select 1 from user_blocks b where (b.blocker_id=u.id and b.blocked_id=${viewer}) or (b.blocked_id=u.id and b.blocker_id=${viewer}))
 and (s.audience='Campus' or exists(select 1 from connections c where c.status='accepted' and ((c.from_user_id=u.id and c.to_user_id=${viewer}) or (c.to_user_id=u.id and c.from_user_id=${viewer}))))`;
}
router.get("/signals/me", async (req, res) => {
  const [mine] = await db
    .select()
    .from(signals)
    .where(eq(signals.owner, req.auth.userId));
  res.set("Cache-Control", "no-store").json({ mine: mine ?? null });
});
router.post("/signals/search", async (req, res) => {
  const me = req.auth.userId,
    parsed = criteria.safeParse(req.body);
  if (!parsed.success || !valid(parsed.data)) {
    res.status(400).json({ error: "Check your time window" });
    return;
  }
  if (await restricted([me])) {
    res.sendStatus(403);
    return;
  }
  const { starts, ends, category, party } = parsed.data;
  const result =
    await db.execute(sql`select s.id,s.owner,s.note,u.name,s.party,s.category,greatest(s.starts,${starts.toISOString()}::timestamptz,now()) as starts,least(s.ends,${ends.toISOString()}::timestamptz) as ends,c.status
 from signals s join users u on u.id=s.owner
 left join connections c on (c.from_user_id=u.id and c.to_user_id=${me}) or (c.to_user_id=u.id and c.from_user_id=${me})
 where ${visible(me)} and s.category=${category} and (s.party='Either' or ${party}='Either' or s.party=${party})
 and s.starts<${ends.toISOString()}::timestamptz and s.ends>${starts.toISOString()}::timestamptz
 and (c.status is null or c.status in ('accepted','pending'))
 order by ends,s.id limit 30`);
  res.set("Cache-Control", "no-store").json(result.rows);
});
router.post("/signals", async (req, res) => {
  const parsed = posting.safeParse(req.body),
    owner = req.auth.userId;
  if (!parsed.success || !valid(parsed.data)) {
    res.status(400).json({ error: "Check the date and description" });
    return;
  }
  const { previous, ...fields } = parsed.data;
  const saved = await db.transaction(async (tx) => {
    const [user] = await tx
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, owner))
      .for("update");
    if (
      !user?.discoverable ||
      user.deletedAt ||
      (await restricted([owner], tx))
    )
      return;
    const [old] = await tx
      .select()
      .from(signals)
      .where(eq(signals.owner, owner));
    if ((old?.id ?? null) !== previous) return;
    if (old) await tx.delete(signals).where(eq(signals.id, old.id));
    return (
      await tx
        .insert(signals)
        .values({ ...fields, owner })
        .returning()
    )[0];
  });
  if (!saved) {
    res.status(409).json({ error: "Check discovery or refresh" });
    return;
  }
  res.json(saved);
});
router.delete("/signals/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    res.sendStatus(400);
    return;
  }
  await db
    .delete(signals)
    .where(and(eq(signals.owner, req.auth.userId), eq(signals.id, id)));
  res.status(204).end();
});
export default router;
