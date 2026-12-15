import { restricted } from "../lib/restrictions";
import { notify } from "../lib/notify";
import { Router, type IRouter } from "express";
import {
  sql,
  eq,
  and,
  or,
  notInArray,
  isNull,
  count,
  gte,
  lte,
  inArray,
} from "drizzle-orm";
import {
  db,
  activitiesTable,
  activityParticipantsTable,
  usersTable,
  connectionsTable,
} from "@workspace/db";
import { z } from "zod";
import { formatUserProfile } from "../lib/userProfile";
import { areUsersBlocked, getBlockedUserIds } from "../lib/blocks";

function incompatible(plan: number, student: number) {
  return sql`select 1 from activity_participants p join user_blocks b on
 ((b.blocker_id=p.user_id and b.blocked_id=${student}) or (b.blocked_id=p.user_id and b.blocker_id=${student}))
 where p.activity_id=${plan} and p.status='accepted' limit 1`;
}
type BookingTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
// Serialize even when two different hosts confirm the same guest simultaneously.
// Under READ COMMITTED the separate query after the lock sees the winning commit.
async function overlaps(
  tx: BookingTx,
  student: number,
  start: Date,
  minutes: number | null | undefined,
) {
  await tx.execute(sql`select pg_advisory_xact_lock(417,${student})`);
  const result =
    await tx.execute(sql`select 1 from activities a where a.status in ('open','full')
 and (a.host_user_id=${student} or exists(select 1 from activity_participants p where p.activity_id=a.id and p.user_id=${student} and p.status='accepted'))
 and a.scheduled_at < ${new Date(+start + (minutes ?? 30) * 60000).toISOString()}::timestamptz
 and a.scheduled_at+coalesce(a.duration_minutes,30)*interval '1 minute'>${start.toISOString()}::timestamptz limit 1`);
  return result.rows.length > 0;
}
const router: IRouter = Router();

// ─── Validation schemas ───────────────────────────────────────────────────────

const CreateActivitySchema = z.object({
  category: z.string().trim().min(1).max(40),
  title: z.string().trim().min(2).max(120),
  location: z.string().trim().min(1).max(200),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  scheduledAt: z.string().datetime(),
  instant: z.boolean().default(false),
  durationMinutes: z.number().int().min(5).max(480).optional(),
  maxParticipants: z.number().int().min(1).max(50).default(4),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(["public", "connections_only"]).default("public"),
  isIndoor: z.boolean().optional(),
});

const ListActivitiesSchema = z.object({
  instantOnly: z.enum(["true", "false"]).optional(),
  finishBy: z.string().datetime({ offset: true }).optional(),
  afterStart: z.string().datetime({ offset: true }).optional(),
  afterId: z.coerce.number().int().positive().max(2147483647).optional(),
  mine: z.literal("true").optional(),
  category: z.string().optional(),
  dayStart: z.string().datetime().optional(),
  date: z.enum(["today", "tomorrow", "week"]).optional(),
  hasSpots: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  isIndoor: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatActivity(
  activity: typeof activitiesTable.$inferSelect,
  host: ReturnType<typeof formatUserProfile>,
  participantCount: number,
  userParticipantStatus: string | null,
  distanceKm: number | null,
  isHost: boolean,
) {
  const showVenue =
    isHost ||
    (userParticipantStatus === "accepted" && activity.status !== "cancelled");
  return {
    id: activity.id,
    category: activity.category,
    title: activity.title,
    location: showVenue ? activity.location : "Location after joining",
    latitude: showVenue ? (activity.latitude ?? null) : null,
    longitude: showVenue ? (activity.longitude ?? null) : null,
    scheduledAt: activity.scheduledAt.toISOString(),
    instant: activity.instant,
    durationMinutes: activity.durationMinutes ?? undefined,
    maxParticipants: activity.maxParticipants,
    participantCount,
    description: activity.description ?? null,
    visibility: activity.visibility,
    status: activity.status,
    isIndoor: activity.isIndoor ?? null,
    host: { id: host.id, name: host.name, avatarUrl: host.avatarUrl },
    distanceKm,
    userParticipantStatus,
    createdAt: activity.createdAt.toISOString(),
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// GET /activities
router.get("/activities", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const query = ListActivitiesSchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { category, date, hasSpots, isIndoor, lat, lng } = query.data;

  // Build date range filter
  const now = new Date();
  let fromDate = now;
  let toDate: Date | null = null;

  const dayStart = query.data.dayStart
    ? new Date(query.data.dayStart)
    : new Date(new Date(now).setHours(0, 0, 0, 0));
  if (date && Math.abs(now.getTime() - dayStart.getTime()) <= 90000000) {
    const day = 86400000;
    if (date === "tomorrow")
      fromDate = new Date(Math.max(now.getTime(), dayStart.getTime() + day));
    toDate = new Date(
      dayStart.getTime() +
        day * (date === "today" ? 1 : date === "tomorrow" ? 2 : 7) -
        1,
    );
  }

  const conditions = [
    gte(activitiesTable.scheduledAt, fromDate),
    inArray(activitiesTable.status, ["open", "full"]),
    ...(toDate ? [lte(activitiesTable.scheduledAt, toDate)] : []),
    ...(category ? [eq(activitiesTable.category, category.toLowerCase())] : []),
    ...(isIndoor !== undefined ? [eq(activitiesTable.isIndoor, isIndoor)] : []),
  ];

  if (query.data.instantOnly === "true")
    conditions.push(eq(activitiesTable.instant, true));
  const { finishBy, afterStart, afterId } = query.data;
  if (Boolean(afterStart) !== Boolean(afterId)) {
    res.status(400).json({ error: "Incomplete cursor" });
    return;
  }
  if (afterStart && afterId)
    conditions.push(
      sql`(activities.scheduled_at, activities.id) > (${afterStart}::timestamptz,${afterId})`,
    );
  if (finishBy) {
    // Apply interval and audience constraints before pagination. Intervals are half-open.
    conditions.push(
      lte(activitiesTable.scheduledAt, new Date(finishBy)),
      sql`
      activities.status='open' and not exists(select 1 from reports where subject_id=activities.host_user_id and status in ('restricted','appealed','upheld')) and activities.host_user_id<>${currentUserId}
      and activities.duration_minutes>0
      and activities.scheduled_at + activities.duration_minutes * interval '1 minute' <= ${finishBy}::timestamptz
      and not exists(select 1 from activity_participants p where p.activity_id=activities.id and p.user_id=${currentUserId})
      and (select count(*) from activity_participants p where p.activity_id=activities.id and p.status='accepted') < activities.max_participants
      and not exists(select 1 from activity_participants p join user_blocks b on
       ((b.blocker_id=p.user_id and b.blocked_id=${currentUserId}) or (b.blocked_id=p.user_id and b.blocker_id=${currentUserId}))
       where p.activity_id=activities.id and p.status='accepted')
      and not exists(select 1 from activities busy where busy.status in ('open','full')
       and (busy.host_user_id=${currentUserId} or exists(select 1 from activity_participants mine where mine.activity_id=busy.id and mine.user_id=${currentUserId} and mine.status='accepted'))
       and busy.scheduled_at < activities.scheduled_at + activities.duration_minutes * interval '1 minute'
       and busy.scheduled_at + coalesce(busy.duration_minutes,30)*interval '1 minute' > activities.scheduled_at)
    `,
    );
  }
  if (query.data.mine)
    conditions.push(
      or(
        eq(activitiesTable.hostUserId, currentUserId),
        inArray(
          activitiesTable.id,
          db
            .select({ id: activityParticipantsTable.activityId })
            .from(activityParticipantsTable)
            .where(eq(activityParticipantsTable.userId, currentUserId)),
        ),
      )!,
    );
  // Resolve accepted connections for visibility enforcement (connections_only activities)
  const acceptedConnections = await db
    .select({
      fromUserId: connectionsTable.fromUserId,
      toUserId: connectionsTable.toUserId,
    })
    .from(connectionsTable)
    .where(
      and(
        or(
          eq(connectionsTable.fromUserId, currentUserId),
          eq(connectionsTable.toUserId, currentUserId),
        ),
        eq(connectionsTable.status, "accepted"),
      ),
    );

  const connectedUserIds = new Set<number>([currentUserId]);
  for (const c of acceptedConnections) {
    connectedUserIds.add(
      c.fromUserId === currentUserId ? c.toUserId : c.fromUserId,
    );
  }

  const blocked = await getBlockedUserIds(currentUserId);
  conditions.push(
    notInArray(activitiesTable.hostUserId, [...blocked]),
    inArray(
      activitiesTable.hostUserId,
      db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(isNull(usersTable.deletedAt)),
    ),
    or(
      eq(activitiesTable.visibility, "public"),
      inArray(activitiesTable.hostUserId, [...connectedUserIds]),
    )!,
    or(
      eq(activitiesTable.status, "open"),
      eq(activitiesTable.hostUserId, currentUserId),
      inArray(
        activitiesTable.id,
        db
          .select({ id: activityParticipantsTable.activityId })
          .from(activityParticipantsTable)
          .where(eq(activityParticipantsTable.userId, currentUserId)),
      ),
    )!,
  );
  const activities = await db
    .select()
    .from(activitiesTable)
    .where(and(...conditions))
    .orderBy(activitiesTable.scheduledAt, activitiesTable.id)
    .limit(finishBy ? 20 : 200); // safety cap — prevent unbounded scans at scale

  if (activities.length === 0) {
    res.json([]);
    return;
  }

  const hostIds = [...new Set(activities.map((a) => a.hostUserId))];

  // Fetch hosts
  const hosts = await db
    .select()
    .from(usersTable)
    .where(inArray(usersTable.id, hostIds));
  const hostMap = new Map(hosts.map((h) => [h.id, h]));

  // Fetch participant counts + current user status
  const activityIds = activities.map((a) => a.id);
  const participants = await db
    .select()
    .from(activityParticipantsTable)
    .where(inArray(activityParticipantsTable.activityId, activityIds));

  const acceptedCountMap = new Map<number, number>();
  const userStatusMap = new Map<number, string>();
  for (const p of participants) {
    if (p.status === "accepted") {
      acceptedCountMap.set(
        p.activityId,
        (acceptedCountMap.get(p.activityId) ?? 0) + 1,
      );
    }
    if (p.userId === currentUserId) {
      userStatusMap.set(p.activityId, p.status);
    }
  }

  let results = activities.map((a) => {
    const host = hostMap.get(a.hostUserId);
    const participantCount = acceptedCountMap.get(a.id) ?? 0;

    // Distance
    let distanceKm: number | null = null;
    if (
      (a.hostUserId === currentUserId ||
        userStatusMap.get(a.id) === "accepted") &&
      lat !== undefined &&
      lng !== undefined &&
      a.latitude != null &&
      a.longitude != null
    ) {
      distanceKm =
        Math.round(haversineKm(lat, lng, a.latitude, a.longitude) * 10) / 10;
    }

    return {
      ...formatActivity(
        a,
        formatUserProfile(host!),
        participantCount,
        userStatusMap.get(a.id) ?? null,
        distanceKm,
        a.hostUserId === currentUserId,
      ),
      isHost: a.hostUserId === currentUserId,
      _scheduledAt: a.scheduledAt,
      _distance: distanceKm,
    };
  });

  // Filter open spots
  if (hasSpots) {
    results = results.filter((r) => r.participantCount < r.maxParticipants);
  }

  // Sort: by distance if coords provided, else by scheduledAt
  if (lat !== undefined && lng !== undefined) {
    results.sort(
      (a, b) => (a._distance ?? Infinity) - (b._distance ?? Infinity),
    );
  } else {
    results.sort((a, b) => a._scheduledAt.getTime() - b._scheduledAt.getTime());
  }

  // Strip internal sort keys
  res.json(results.map(({ _scheduledAt: _s, _distance: _d, ...rest }) => rest));
});

async function canViewActivity(
  currentUserId: number,
  activity: typeof activitiesTable.$inferSelect,
) {
  if (await areUsersBlocked(currentUserId, activity.hostUserId)) return false;
  const [host] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(
      and(eq(usersTable.id, activity.hostUserId), isNull(usersTable.deletedAt)),
    );
  if (!host) return false;
  // Enforce connections_only visibility: only the host and their connections can see it
  if (
    activity.visibility === "connections_only" &&
    activity.hostUserId !== currentUserId
  ) {
    const [connection] = await db
      .select({ id: connectionsTable.id })
      .from(connectionsTable)
      .where(
        and(
          or(
            and(
              eq(connectionsTable.fromUserId, currentUserId),
              eq(connectionsTable.toUserId, activity.hostUserId),
            ),
            and(
              eq(connectionsTable.fromUserId, activity.hostUserId),
              eq(connectionsTable.toUserId, currentUserId),
            ),
          ),
          eq(connectionsTable.status, "accepted"),
        ),
      )
      .limit(1);

    return Boolean(connection);
  }
  return true;
}

// GET /activities/:id
router.get("/activities/:id", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [activity] = await db
    .select()
    .from(activitiesTable)
    .where(eq(activitiesTable.id, id));

  if (!activity) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }

  if (!(await canViewActivity(currentUserId, activity))) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }

  const [host] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, activity.hostUserId));

  const participants = await db
    .select({
      id: activityParticipantsTable.id,
      userId: usersTable.id,
      name: usersTable.name,
      status: activityParticipantsTable.status,
    })
    .from(activityParticipantsTable)
    .innerJoin(usersTable, eq(usersTable.id, activityParticipantsTable.userId))
    .where(
      and(
        eq(activityParticipantsTable.activityId, id),
        isNull(usersTable.deletedAt),
      ),
    )
    .orderBy(activityParticipantsTable.id);
  const accepted = participants.filter((p) => p.status === "accepted");
  const mine = participants.find((p) => p.userId === currentUserId);
  const isHost = currentUserId === activity.hostUserId;
  const blocked = await getBlockedUserIds(currentUserId);
  const visible = participants.filter((p) => !blocked.has(p.userId));
  res.json({
    ...formatActivity(
      activity,
      formatUserProfile(host!),
      accepted.length,
      mine?.status ?? null,
      null,
      isHost,
    ),
    isHost,
    roster:
      isHost || mine?.status === "accepted"
        ? visible.filter((p) => p.status === "accepted")
        : [],
    requests:
      isHost &&
      activity.scheduledAt > new Date() &&
      activity.status !== "cancelled"
        ? visible.filter((p) => p.status === "pending")
        : [],
  });
});

// POST /activities
router.post("/activities", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const parsed = CreateActivitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { scheduledAt, ...rest } = parsed.data;

  if (new Date(scheduledAt) <= new Date()) {
    res.status(400).json({ error: "Choose a future time" });
    return;
  }
  const activity = await db.transaction(async (tx) => {
    if (
      await overlaps(
        tx,
        currentUserId,
        new Date(scheduledAt),
        rest.durationMinutes,
      )
    )
      return;
    const [row] = await tx
      .insert(activitiesTable)
      .values({
        ...rest,
        durationMinutes: rest.durationMinutes ?? 30,
        hostUserId: currentUserId,
        scheduledAt: new Date(scheduledAt),
      })
      .returning();
    return row;
  });
  if (!activity) {
    res.status(409).json({ error: "You already have a plan at this time." });
    return;
  }
  const [host] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, currentUserId));

  res.status(201).json({
    ...formatActivity(activity, formatUserProfile(host!), 0, null, null, true),
    isHost: true,
  });
});

// POST /activities/:id/join
// Race-condition safe: relies on the DB-level unique constraint
// (activity_participants_activity_user_unique_idx) via onConflictDoNothing
// instead of a SELECT-then-INSERT pattern.
router.post("/activities/:id/join", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;
  const activityId = parseInt(req.params.id);

  if (isNaN(activityId)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [activity] = await db
    .select()
    .from(activitiesTable)
    .where(eq(activitiesTable.id, activityId));

  if (!activity) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }

  if (activity.hostUserId === currentUserId) {
    res.status(400).json({ error: "You are the host" });
    return;
  }

  if (!(await canViewActivity(currentUserId, activity))) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }

  if (activity.status === "full" && activity.scheduledAt > new Date()) {
    const [mine] = await db
      .select()
      .from(activityParticipantsTable)
      .where(
        and(
          eq(activityParticipantsTable.activityId, activityId),
          eq(activityParticipantsTable.userId, currentUserId),
          eq(activityParticipantsTable.status, "accepted"),
        ),
      );
    if (mine) {
      res.json({ status: "accepted" });
      return;
    }
  }
  if (activity.status !== "open") {
    res.status(400).json({ error: "Activity is not open" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const active = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(
        and(
          inArray(usersTable.id, [activity.hostUserId, currentUserId]),
          isNull(usersTable.deletedAt),
        ),
      )
      .orderBy(usersTable.id)
      .for("share");
    if (
      active.length !== 2 ||
      (await restricted([currentUserId, activity.hostUserId], tx)) ||
      (await areUsersBlocked(currentUserId, activity.hostUserId, tx))
    )
      return;
    const [current] = await tx
      .select()
      .from(activitiesTable)
      .where(eq(activitiesTable.id, activityId))
      .for("update");
    if (
      !current ||
      current.status !== "open" ||
      current.scheduledAt <= new Date()
    )
      return;
    if ((await tx.execute(incompatible(activityId, currentUserId))).rows.length)
      return;
    if (current.instant) {
      const [prior] = await tx
        .select()
        .from(activityParticipantsTable)
        .where(
          and(
            eq(activityParticipantsTable.activityId, activityId),
            eq(activityParticipantsTable.userId, currentUserId),
          ),
        );
      if (prior?.status === "accepted")
        return { code: 200, status: "accepted" };
      if (
        await overlaps(
          tx,
          currentUserId,
          current.scheduledAt,
          current.durationMinutes,
        )
      )
        return;
    }
    const [joined] = await tx
      .insert(activityParticipantsTable)
      .values({
        activityId,
        userId: currentUserId,
        status: current.instant ? "accepted" : "pending",
      })
      .onConflictDoNothing()
      .returning();
    if (joined) {
      if (current.instant) {
        const [seats] = await tx
          .select({ used: count() })
          .from(activityParticipantsTable)
          .where(
            and(
              eq(activityParticipantsTable.activityId, activityId),
              eq(activityParticipantsTable.status, "accepted"),
            ),
          );
        if (seats.used > current.maxParticipants)
          throw Error("Capacity invariant");
        if (seats.used === current.maxParticipants)
          await tx
            .update(activitiesTable)
            .set({ status: "full" })
            .where(eq(activitiesTable.id, activityId));
      }
      await notify(tx, {
        userId: current.hostUserId,
        actorId: currentUserId,
        type: "activity",
        activityId,
        message:
          (current.instant ? "Someone joined " : "New join request for ") +
          current.title,
      });
      return { code: 201, status: joined.status };
    }
    const [existing] = await tx
      .select()
      .from(activityParticipantsTable)
      .where(
        and(
          eq(activityParticipantsTable.activityId, activityId),
          eq(activityParticipantsTable.userId, currentUserId),
        ),
      );
    if (existing.status === "rejected") return;
    return { code: 200, status: existing.status };
  });
  if (!result) {
    res.status(409).json({ error: "Activity closed" });
    return;
  }
  res.status(result.code).json({ status: result.status });
});

// PATCH /activities/:id/participants/:participantId
router.patch(
  "/activities/:id/participants/:participantId",
  async (req, res): Promise<void> => {
    const currentUserId = req.auth.userId;
    const activityId = parseInt(req.params.id);
    const participantId = parseInt(req.params.participantId);

    if (isNaN(activityId) || isNaN(participantId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const parsed = z
      .object({ status: z.enum(["accepted", "rejected"]) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const decision = parsed.data.status;
    const result = await db.transaction(async (tx) => {
      // Serialize decisions for this activity before counting its remaining seats.
      const [activity] = await tx
        .select()
        .from(activitiesTable)
        .where(eq(activitiesTable.id, activityId))
        .for("update");
      if (!activity || activity.hostUserId !== currentUserId) {
        return {
          code: 403,
          body: { error: "Only the host can manage requests" },
        };
      }
      const [member] = await tx
        .select()
        .from(activityParticipantsTable)
        .where(
          and(
            eq(activityParticipantsTable.id, participantId),
            eq(activityParticipantsTable.activityId, activityId),
          ),
        );
      if (!member) return { code: 404, body: { error: "Request not found" } };
      if (member.status === decision)
        return { code: 200, body: { status: decision } };
      if (member.status !== "pending")
        return { code: 409, body: { error: "Request already decided" } };
      if (
        !["open", "full"].includes(activity.status) ||
        activity.scheduledAt <= new Date()
      ) {
        return { code: 409, body: { error: "This session is closed" } };
      }
      if (
        decision === "accepted" &&
        ((await restricted([currentUserId, member.userId], tx)) ||
          (await areUsersBlocked(currentUserId, member.userId, tx)) ||
          (await tx.execute(incompatible(activityId, member.userId))).rows
            .length)
      ) {
        return { code: 409, body: { error: "Request unavailable" } };
      }
      const [seats] = await tx
        .select({ used: count() })
        .from(activityParticipantsTable)
        .where(
          and(
            eq(activityParticipantsTable.activityId, activityId),
            eq(activityParticipantsTable.status, "accepted"),
          ),
        );
      if (decision === "accepted" && seats.used >= activity.maxParticipants) {
        return { code: 409, body: { error: "This session is full" } };
      }
      if (
        decision === "accepted" &&
        (await overlaps(
          tx,
          member.userId,
          activity.scheduledAt,
          activity.durationMinutes,
        ))
      )
        return { code: 409, body: { error: "Request unavailable" } };
      await tx
        .update(activityParticipantsTable)
        .set({ status: decision })
        .where(eq(activityParticipantsTable.id, member.id));
      await notify(tx, {
        actorId: currentUserId,
        userId: member.userId,
        type: "activity",
        activityId,
        message:
          activity.title +
          (decision === "accepted"
            ? " · Your place is confirmed"
            : " · Your request was declined"),
      });
      const used = seats.used + Number(decision === "accepted");
      await tx
        .update(activitiesTable)
        .set({ status: used >= activity.maxParticipants ? "full" : "open" })
        .where(eq(activitiesTable.id, activityId));
      return { code: 200, body: { status: decision } };
    });
    res.status(result.code).json(result.body);
  },
);

// All roster mutations lock the activity before changing its seats.
router.delete(["/activities/:id", "/activities/:id/join"], async (req, res) => {
  const id = Number(req.params.id);
  const userId = req.auth.userId;
  if (!Number.isSafeInteger(id)) {
    res.status(400).json({ error: "Invalid activity" });
    return;
  }
  const leave = req.path.endsWith("/join");
  const success = await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(activitiesTable)
      .where(eq(activitiesTable.id, id))
      .for("update");
    if (
      !session ||
      !["open", "full"].includes(session.status) ||
      session.scheduledAt <= new Date()
    )
      return false;
    if (leave) {
      const [member] = await tx
        .delete(activityParticipantsTable)
        .where(
          and(
            eq(activityParticipantsTable.activityId, id),
            eq(activityParticipantsTable.userId, userId),
            inArray(activityParticipantsTable.status, ["pending", "accepted"]),
          ),
        )
        .returning();
      if (!member) return false;
      if (member.status === "accepted")
        await tx
          .update(activitiesTable)
          .set({ status: "open" })
          .where(eq(activitiesTable.id, id));
      await notify(tx, {
        userId: session.hostUserId,
        actorId: userId,
        type: "activity",
        activityId: id,
        message: "A participant withdrew from " + session.title,
      });
    } else {
      if (session.hostUserId !== userId) return false;
      await tx
        .update(activitiesTable)
        .set({ status: "cancelled" })
        .where(eq(activitiesTable.id, id));
      const members = await tx
        .select()
        .from(activityParticipantsTable)
        .where(
          and(
            eq(activityParticipantsTable.activityId, id),
            inArray(activityParticipantsTable.status, ["accepted", "pending"]),
          ),
        );
      for (const member of members)
        await notify(tx, {
          userId: member.userId,
          actorId: userId,
          type: "activity",
          message: session.title + " was cancelled by the host",
        });
    }
    return true;
  });
  if (!success) {
    res.status(409).json({ error: "Activity unavailable" });
    return;
  }
  res.json({ ok: true });
});
export default router;
