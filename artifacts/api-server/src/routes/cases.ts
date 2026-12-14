import { restricted } from "../lib/restrictions";
import { Router, type IRouter } from "express";
import {
  db,
  reportsTable as cases,
  decisionsTable,
  notificationsTable,
} from "@workspace/db";
import { and, eq, or, desc, inArray } from "drizzle-orm";
import { z } from "zod";
const router: IRouter = Router();
function staff(sub: string) {
  return (
    !!sub &&
    !!process.env.CIRCL_MODERATORS?.split(",")
      .map((x) => x.trim())
      .includes(sub)
  );
}
router.get("/cases", async (req, res) => {
  const id = req.auth.userId;
  const moderator = staff(req.auth.supabaseUserId);
  const page = z.coerce
    .number()
    .int()
    .min(0)
    .max(100000)
    .safeParse(req.query.page ?? 0);
  if (!page.success) {
    res.status(400).json({ error: "Invalid page" });
    return;
  }
  const rows = await db
    .select()
    .from(cases)
    .where(
      moderator
        ? undefined
        : or(
            eq(cases.reporterId, id),
            and(
              eq(cases.subjectId, id),
              inArray(cases.status, [
                "restricted",
                "appealed",
                "upheld",
                "lifted",
              ]),
            ),
          ),
    )
    .orderBy(desc(cases.priority), desc(cases.updatedAt), desc(cases.id))
    .offset(page.data * 25)
    .limit(26);
  const more = rows.length > 25;
  if (more) rows.pop();
  if (!moderator) {
    res.json({
      moderator,
      more,
      rows: rows.map((r) => ({
        id: r.id,
        status: r.status,
        own: r.reporterId === id,
      })),
    });
    return;
  }
  const log = await db
    .select()
    .from(decisionsTable)
    .where(
      inArray(
        decisionsTable.reportId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(decisionsTable.id);
  res.json({
    moderator,
    more,
    rows: rows.map((r) => ({
      ...(r.subjectId === id || r.reporterId === id
        ? { id: r.id, status: r.status }
        : r),
      own: r.reporterId === id,
      subject: r.subjectId === id,
      history:
        r.subjectId === id || r.reporterId === id
          ? []
          : log.filter((l) => l.reportId === r.id),
    })),
  });
});
router.post("/cases/:id", async (req, res) => {
  const input = z
    .object({
      state: z.enum([
        "review",
        "urgent",
        "dismissed",
        "restricted",
        "appealed",
        "upheld",
        "lifted",
      ]),
      note: z.string().trim().min(3).max(600),
    })
    .safeParse(req.body);
  const cid = z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .safeParse(req.params.id);
  if (!input.success || !cid.success) {
    res.status(400).json({ error: "Check decision and reason" });
    return;
  }
  const { state, note } = input.data;
  const actor = req.auth.userId;
  const ok = await db.transaction(async (tx) => {
    const [r] = await tx
      .select()
      .from(cases)
      .where(eq(cases.id, cid.data))
      .for("update");
    if (!r) return false;
    if (state === "appealed") {
      if (actor !== r.subjectId || r.status !== "restricted") return false;
    } else {
      if (
        !staff(req.auth.supabaseUserId) ||
        actor === r.subjectId ||
        actor === r.reporterId
      )
        return false;
      if (r.status === "appealed") {
        const [conflict] = await tx
          .select({ id: decisionsTable.id })
          .from(decisionsTable)
          .where(
            and(
              eq(decisionsTable.reportId, r.id),
              eq(decisionsTable.actor, actor),
              eq(decisionsTable.state, "restricted"),
            ),
          )
          .limit(1);
        if (conflict) return false;
      }
      const allowed: Record<string, string[]> = {
        pending: ["review", "urgent"],
        review: ["urgent", "dismissed", "restricted"],
        urgent: ["dismissed", "restricted"],
        restricted: ["lifted"],
        appealed: ["upheld", "lifted"],
        upheld: ["lifted"],
      };
      if (
        !allowed[r.status]?.includes(state) ||
        (!r.subjectId && state === "restricted")
      )
        return false;
    }
    await tx
      .update(cases)
      .set({
        status: state,
        priority:
          state === "urgent" || state === "appealed"
            ? 2
            : state === "review"
              ? 1
              : 0,
      })
      .where(eq(cases.id, r.id));
    await tx
      .insert(decisionsTable)
      .values({ actor, reportId: r.id, state, note });
    if (["dismissed", "restricted", "upheld", "lifted"].includes(state)) {
      if (r.reporterId)
        await tx.insert(notificationsTable).values({
          type: "safety",
          userId: r.reporterId,
          message: "Report reviewed. See Settings → Safety cases.",
        });
      if (r.subjectId && state !== "dismissed")
        await tx.insert(notificationsTable).values({
          type: "safety",
          userId: r.subjectId,
          message: "Account decision updated. See Settings → Safety cases.",
        });
    }
    return true;
  });
  res.status(ok ? 200 : 403).json({ ok });
});
router.use(async (req, res, next) => {
  if (
    req.method === "POST" &&
    /^\/(activities|connections|conversations)(\/|$)/i.test(req.path)
  ) {
    if (await restricted([req.auth.userId])) {
      res
        .status(403)
        .json({ error: "Posting restricted. See Safety cases in Settings." });
      return;
    }
  }
  next();
});
export default router;
