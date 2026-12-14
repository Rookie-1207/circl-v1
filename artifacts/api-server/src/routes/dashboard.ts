import { getBlockedUserIds } from "../lib/blocks";
import { Router, type IRouter } from "express";
import {
  eq,
  and,
  or,
  desc,
  inArray,
  count,
  ne,
  gte,
  notInArray,
  isNull,
} from "drizzle-orm";
import {
  db,
  activitiesTable,
  activityParticipantsTable,
  usersTable,
  connectionsTable,
  conversationsTable,
  messagesTable,
} from "@workspace/db";
import { GetDashboardStatsResponse } from "@workspace/api-zod";
import { formatUserProfile } from "../lib/userProfile";

const router: IRouter = Router();

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const hidden = [...(await getBlockedUserIds(currentUserId))];
  const active = db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(isNull(usersTable.deletedAt));
  const visible = and(
    inArray(connectionsTable.fromUserId, active),
    inArray(connectionsTable.toUserId, active),
    notInArray(connectionsTable.fromUserId, hidden),
    notInArray(connectionsTable.toUserId, hidden),
  );
  // Total matches (accepted connections)
  const [matches] = await db
    .select({ total: count() })
    .from(connectionsTable)
    .where(
      and(
        visible,
        or(
          eq(connectionsTable.fromUserId, currentUserId),
          eq(connectionsTable.toUserId, currentUserId),
        ),
        eq(connectionsTable.status, "accepted"),
      ),
    );

  // Pending requests sent to current user
  const [pendingRequests] = await db
    .select({ total: count() })
    .from(connectionsTable)
    .where(
      and(
        visible,
        eq(connectionsTable.toUserId, currentUserId),
        eq(connectionsTable.status, "pending"),
      ),
    );

  // Conversations the current user is part of
  const userConversations = await db
    .select()
    .from(conversationsTable)
    .where(
      or(
        eq(conversationsTable.user1Id, currentUserId),
        eq(conversationsTable.user2Id, currentUserId),
      ),
    );

  const userConvIds = userConversations
    .filter((c) => !hidden.includes(c.user1Id) && !hidden.includes(c.user2Id))
    .map((c) => c.id);

  // Unread messages — scoped to user's conversations, not sent by current user
  // Single targeted query; never fetches messages from other users' conversations
  let newMessages = 0;
  if (userConvIds.length > 0) {
    const [unreadResult] = await db
      .select({ value: count() })
      .from(messagesTable)
      .where(
        and(
          inArray(messagesTable.conversationId, userConvIds),
          inArray(messagesTable.senderId, active),
          eq(messagesTable.isRead, false),
          ne(messagesTable.senderId, currentUserId),
        ),
      );
    newMessages = unreadResult?.value ?? 0;
  }

  // Recent matches — fetch only the 5 most recent accepted connections
  const recentMatchConnections = await db
    .select()
    .from(connectionsTable)
    .where(
      and(
        visible,
        or(
          eq(connectionsTable.fromUserId, currentUserId),
          eq(connectionsTable.toUserId, currentUserId),
        ),
        eq(connectionsTable.status, "accepted"),
      ),
    )
    .orderBy(desc(connectionsTable.createdAt))
    .limit(5);

  // Fetch only the users referenced by recent matches (not the whole table)
  const recentMatchUserIds = recentMatchConnections.map((c) =>
    c.fromUserId === currentUserId ? c.toUserId : c.fromUserId,
  );

  const recentMatchUsers =
    recentMatchUserIds.length > 0
      ? await db
          .select()
          .from(usersTable)
          .where(inArray(usersTable.id, recentMatchUserIds))
      : [];
  const recentUserMap = new Map(recentMatchUsers.map((u) => [u.id, u]));

  const recentMatches = recentMatchConnections
    .map((c) => {
      const otherId =
        c.fromUserId === currentUserId ? c.toUserId : c.fromUserId;
      const user = recentUserMap.get(otherId);
      return user ? formatUserProfile(user) : null;
    })
    .filter(Boolean);

  const plans = await db
    .select({ category: activitiesTable.category, count: count() })
    .from(activitiesTable)
    .where(
      and(
        gte(activitiesTable.scheduledAt, new Date()),
        inArray(activitiesTable.status, ["open", "full"]),
        notInArray(activitiesTable.hostUserId, hidden),
        inArray(activitiesTable.hostUserId, active),
        or(
          eq(activitiesTable.hostUserId, currentUserId),
          inArray(
            activitiesTable.id,
            db
              .select({ id: activityParticipantsTable.activityId })
              .from(activityParticipantsTable)
              .where(
                and(
                  eq(activityParticipantsTable.userId, currentUserId),
                  eq(activityParticipantsTable.status, "accepted"),
                ),
              ),
          ),
        ),
      ),
    )
    .groupBy(activitiesTable.category)
    .orderBy(desc(count()), activitiesTable.category);
  const activityByCategory = plans.slice(0, 6);

  res.json(
    GetDashboardStatsResponse.parse({
      totalMatches: matches.total,
      pendingRequests: pendingRequests.total,
      newMessages,
      upcomingPlans: plans.reduce((total, item) => total + item.count, 0),
      recentMatches,
      activityByCategory,
    }),
  );
});

export default router;
