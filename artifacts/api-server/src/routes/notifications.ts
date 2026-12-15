import { signalsTable } from "@workspace/db";
import { getBlockedUserIds } from "../lib/blocks";
import { Router, type IRouter } from "express";
import { eq, and, desc, inArray, or, isNull, notInArray } from "drizzle-orm";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { formatUserProfile } from "../lib/userProfile";
import { z } from "zod";
import {
  ClearReadNotificationsResponse,
  ListNotificationsResponse,
  MarkAllNotificationsReadResponse,
  MarkNotificationReadParams,
  MarkNotificationReadResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/notifications", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, currentUserId))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(100); // cap to 100 most recent

  // Fetch only the actor users referenced by these notifications (not the whole table)
  const actorIds = [
    ...new Set(
      notifications
        .map((n) => n.actorId)
        .filter((id): id is number => id !== null),
    ),
  ];
  const actors =
    actorIds.length > 0
      ? await db
          .select()
          .from(usersTable)
          .where(inArray(usersTable.id, actorIds))
      : [];
  const userMap = new Map(actors.map((u) => [u.id, u]));

  const blocked = await getBlockedUserIds(currentUserId);
  const result = notifications
    .filter(
      (n) =>
        !n.actorId ||
        (!blocked.has(n.actorId) && !userMap.get(n.actorId)?.deletedAt),
    )
    .map((n) => ({
      id: n.id,
      type: n.type,
      activityId: n.activityId,
      message: n.message,
      isRead: n.isRead,
      actorId: n.actorId ?? null,
      actor: n.actorId ? formatUserProfile(userMap.get(n.actorId)!) : undefined,
      createdAt: n.createdAt.toISOString(),
    }));

  res.json(ListNotificationsResponse.parse(result));
});

router.delete("/notifications/read", async (req, res) => {
  const removed = await db
    .delete(notificationsTable)
    .where(
      and(
        eq(notificationsTable.userId, req.auth.userId),
        eq(notificationsTable.isRead, true),
      ),
    )
    .returning({ id: notificationsTable.id });
  res.json(ClearReadNotificationsResponse.parse({ count: removed.length }));
});

router.patch("/notifications/read-all", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const updated = await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(
      and(
        eq(notificationsTable.userId, currentUserId),
        eq(notificationsTable.isRead, false),
      ),
    )
    .returning();

  res.json(MarkAllNotificationsReadResponse.parse({ count: updated.length }));
});

router.patch("/notifications/:id/read", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const pathParams = MarkNotificationReadParams.safeParse(req.params);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  const blocked = [...(await getBlockedUserIds(currentUserId))];
  const [notification] = await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(
      and(
        eq(notificationsTable.id, pathParams.data.id),
        or(
          isNull(notificationsTable.actorId),
          notInArray(notificationsTable.actorId, blocked),
        ),
        eq(notificationsTable.userId, currentUserId),
      ),
    )
    .returning();

  if (!notification) {
    res.status(404).json({ error: "Notification not found" });
    return;
  }

  // Fetch only the actor user for this notification (not the whole table)
  let actor = undefined;
  if (notification.actorId) {
    const [actorUser] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, notification.actorId));
    if (!actorUser || actorUser.deletedAt) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }
    actor = formatUserProfile(actorUser);
  }

  res.json(
    MarkNotificationReadResponse.parse({
      id: notification.id,
      type: notification.type,
      activityId: notification.activityId,
      message: notification.message,
      isRead: notification.isRead,
      actorId: notification.actorId ?? null,
      actor,
      createdAt: notification.createdAt.toISOString(),
    }),
  );
});

const preferences = z.object({
  discoverable: z.boolean().optional(),
  muted: z
    .array(
      z.enum([
        "connection_request",
        "connection_accepted",
        "message",
        "activity",
      ]),
    )
    .max(4),
});
router.get("/preferences", async (req, res) => {
  const [row] = await db
    .select({
      muted: usersTable.mutedNotifications,
      discoverable: usersTable.discoverable,
    })
    .from(usersTable)
    .where(eq(usersTable.id, req.auth.userId));
  res.json(row);
});
router.patch("/preferences", async (req, res) => {
  const body = preferences.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid notification settings" });
    return;
  }
  const [updated] = await db.transaction(async (tx) => {
    const result = await tx
      .update(usersTable)
      .set({
        mutedNotifications: body.data.muted,
        discoverable: body.data.discoverable,
      })
      .where(eq(usersTable.id, req.auth.userId))
      .returning({
        muted: usersTable.mutedNotifications,
        discoverable: usersTable.discoverable,
      });
    if (body.data.discoverable === false)
      await tx
        .delete(signalsTable)
        .where(eq(signalsTable.owner, req.auth.userId));
    return result;
  });
  res.json(updated);
});
export default router;
