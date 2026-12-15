import { releaseSeats } from "../lib/release-seats";
import { Router, type IRouter } from "express";
import { eq, or, not, inArray, ilike, and, sql } from "drizzle-orm";
import { db, usersTable, connectionsTable } from "@workspace/db";
import { z } from "zod";
import {
  GetMyProfileResponse,
  UpdateMyProfileBody,
  UpdateMyProfileResponse,
  DiscoverUsersQueryParams,
  DiscoverUsersResponseItem,
  GetUserProfileParams,
  GetUserProfileResponse,
} from "@workspace/api-zod";
import { formatUserProfile } from "../lib/userProfile";
import { getBlockedUserIds, areUsersBlocked } from "../lib/blocks";

const router: IRouter = Router();

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .optional();

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "Use a web address")
  .optional()
  .or(z.literal("").transform(() => null));

const tagList = z
  .array(z.string().trim().min(1).max(40))
  .max(20)
  .transform((items) => Array.from(new Set(items)));

const ProfileUpdateValidation = UpdateMyProfileBody.extend({
  name: z.string().trim().min(2).max(80).optional(),
  bio: optionalText(500),
  department: optionalText(120),
  year: optionalText(40),
  section: optionalText(40),
  studentType: z.enum(["hostel", "day_scholar"]).optional(),
  githubUrl: optionalUrl.optional(),
  linkedinUrl: optionalUrl.optional(),
  interests: tagList.optional(),
  lookingFor: tagList.optional(),
  availability: tagList.optional(),
  goals: optionalText(500),
  avatarUrl: optionalUrl.optional(),
});

router.get("/users/me/export", async (req, res) => {
  if (!req.auth.recentPassword) {
    res.status(403).json({ error: "Sign in again to export" });
    return;
  }
  const id = req.auth.userId;
  const result = await db.execute(sql`select
 (select to_jsonb(s) from signals s where owner=${id}) as signal,
 (select to_jsonb(u)-'supabase_user_id' from users u where id=${id}) as profile,
 (select jsonb_agg(to_jsonb(a)) from activities a where host_user_id=${id}) as hosted,
 (select jsonb_agg(to_jsonb(p)) from activity_participants p where user_id=${id}) as bookings,
 (select jsonb_agg(jsonb_build_object('content',content,'sent',created_at)) from messages where sender_id=${id}) as sent`);
  res.attachment("circl-data.json").json(result.rows[0]);
});
router.get("/users/me", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, currentUserId));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(GetMyProfileResponse.parse(formatUserProfile(user, true)));
});

router.patch("/users/me", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const parsed = ProfileUpdateValidation.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (process.env.CIRCL_CAMPUS && parsed.data.avatarUrl) {
    res
      .status(403)
      .json({ error: "Profile photos are disabled for this campus" });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.id, currentUserId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(UpdateMyProfileResponse.parse(formatUserProfile(updated, true)));
});

// DELETE /users/me — soft-delete account, schedules permanent deletion in 30 days
router.delete("/users/me", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  if (!req.auth.recentPassword) {
    res.status(403).json({
      error: "Confirm your password again before deleting your account.",
    });
    return;
  }
  const now = new Date();
  const scheduledDeletionAt = new Date(
    now.getTime() + 30 * 24 * 60 * 60 * 1000,
  );

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(usersTable)
      .set({ deletedAt: now, scheduledDeletionAt })
      .where(eq(usersTable.id, currentUserId))
      .returning();
    if (row)
      await tx.execute(sql`delete from signals where owner=${currentUserId}`);
    if (row) await releaseSeats(tx, currentUserId);
    return row;
  });
  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    message:
      "Your account is deactivated. Permanent removal is scheduled after 30 days.",
  });
});

router.get("/users", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const params = DiscoverUsersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { category, search, university } = params.data;

  // Get connection ids to exclude already-connected users
  const existingConnections = await db
    .select({
      toUserId: connectionsTable.toUserId,
      fromUserId: connectionsTable.fromUserId,
      status: connectionsTable.status,
    })
    .from(connectionsTable)
    .where(
      or(
        eq(connectionsTable.fromUserId, currentUserId),
        eq(connectionsTable.toUserId, currentUserId),
      ),
    );

  const excludedIds = new Set<number>([currentUserId]);
  for (const conn of existingConnections) {
    if (conn.status === "passed" && conn.fromUserId !== currentUserId) continue;
    excludedIds.add(conn.fromUserId);
    excludedIds.add(conn.toUserId);
  }

  // Also exclude blocked users (bidirectional)
  const blockedIds = await getBlockedUserIds(currentUserId);
  for (const id of blockedIds) excludedIds.add(id);

  // Build SQL-level conditions to avoid loading records we'll immediately discard
  const conditions = [
    eq(usersTable.discoverable, true),
    not(inArray(usersTable.id, Array.from(excludedIds))),
    // Exclude soft-deleted accounts
    sql`${usersTable.deletedAt} IS NULL`,
    ...(search
      ? [
          or(
            ilike(usersTable.name, `%${search}%`),
            ilike(usersTable.university, `%${search}%`),
            ilike(sql`coalesce(${usersTable.bio}, '')`, `%${search}%`),
          ),
        ]
      : []),
    ...(university ? [ilike(usersTable.university, `%${university}%`)] : []),
  ];

  if (category)
    conditions.push(
      sql`exists (select 1 from unnest(${usersTable.lookingFor}) as intent where lower(intent)=lower(${category}))`,
    );
  const [me] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, currentUserId));
  const shared = (
    column:
      | typeof usersTable.interests
      | typeof usersTable.lookingFor
      | typeof usersTable.availability,
    choices: string[],
  ) =>
    sql`(select count(distinct lower(tag)) from unnest(${column}) as tag where lower(tag) in (select jsonb_array_elements_text(${JSON.stringify(choices.map((v) => v.toLowerCase()))}::jsonb)))`;
  const score =
    sql<number>`least(100,30 + 15*${shared(usersTable.interests, me.interests)}
    + 20*${shared(usersTable.lookingFor, me.lookingFor)} + 10*${shared(usersTable.availability, me.availability)})`.mapWith(
      Number,
    );
  const offset = z.coerce
    .number()
    .int()
    .min(0)
    .max(1000000)
    .safeParse(req.query.offset ?? 0);
  if (!offset.success) {
    res.status(400).json({ error: "Invalid offset" });
    return;
  }
  const rows = await db
    .select({ user: usersTable, score })
    .from(usersTable)
    .where(and(...conditions))
    .orderBy(sql`${score} desc`, usersTable.id)
    .limit(30)
    .offset(offset.data);
  const results = rows.map((row) =>
    DiscoverUsersResponseItem.parse({
      user: formatUserProfile(row.user),
      compatibilityScore: row.score,
    }),
  );
  res.json(results);
});

router.get("/users/:id", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const params = GetUserProfileParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  // Block check — treat blocked profiles as not found
  if (await areUsersBlocked(currentUserId, params.data.id)) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(
      and(
        eq(usersTable.id, params.data.id),
        sql`${usersTable.deletedAt} IS NULL`,
      ),
    );

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const [friend] =
    !user.discoverable && user.id !== currentUserId
      ? await db
          .select({ id: connectionsTable.id })
          .from(connectionsTable)
          .where(
            and(
              eq(connectionsTable.status, "accepted"),
              or(
                and(
                  eq(connectionsTable.fromUserId, currentUserId),
                  eq(connectionsTable.toUserId, user.id),
                ),
                and(
                  eq(connectionsTable.toUserId, currentUserId),
                  eq(connectionsTable.fromUserId, user.id),
                ),
              ),
            ),
          )
          .limit(1)
      : [];
  res.json(
    GetUserProfileResponse.parse(
      formatUserProfile(user, user.id === currentUserId, !!friend),
    ),
  );
});

export default router;
