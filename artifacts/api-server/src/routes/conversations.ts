import { notify } from "../lib/notify";
import { Router, type IRouter } from "express";
import { eq, or, and, isNull, lt, desc, inArray, count, ne } from "drizzle-orm";
import {
  db,
  conversationsTable,
  messagesTable,
  usersTable,
} from "@workspace/db";
import { formatUserProfile } from "../lib/userProfile";
import { areUsersBlocked, getBlockedUserIds } from "../lib/blocks";
import {
  GetMessagesParams,
  GetMessagesResponse,
  SendMessageParams,
  SendMessageBody,
  SendMessageResponse,
  ListConversationsResponse,
} from "@workspace/api-zod";
import { z } from "zod";

// Message content cap — enforced here since SendMessageBody is generated
const MESSAGE_MAX_LENGTH = 4000;
const SafeSendMessageBody = SendMessageBody.and(
  z.object({ content: z.string().min(1).max(MESSAGE_MAX_LENGTH) }),
);

const router: IRouter = Router();

router.get("/conversations", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const convs = await db
    .select()
    .from(conversationsTable)
    .where(
      or(
        eq(conversationsTable.user1Id, currentUserId),
        eq(conversationsTable.user2Id, currentUserId),
      ),
    )
    .orderBy(desc(conversationsTable.updatedAt));

  if (convs.length === 0) {
    res.json(ListConversationsResponse.parse([]));
    return;
  }

  // Fetch only the "other" users — not the whole users table
  const otherUserIds = [
    ...new Set(
      convs.map((c) => (c.user1Id === currentUserId ? c.user2Id : c.user1Id)),
    ),
  ];
  const otherUsers = await db
    .select()
    .from(usersTable)
    .where(inArray(usersTable.id, otherUserIds));
  const userMap = new Map(otherUsers.map((u) => [u.id, u]));

  // Get blocked user IDs to filter conversations
  const blockedIds = await getBlockedUserIds(currentUserId);

  // Filter out conversations where the other party is blocked
  const visibleConvs = convs.filter((c) => {
    const otherId = c.user1Id === currentUserId ? c.user2Id : c.user1Id;
    return !blockedIds.has(otherId) && !userMap.get(otherId)?.deletedAt;
  });

  if (visibleConvs.length === 0) {
    res.json(ListConversationsResponse.parse([]));
    return;
  }

  const convIds = visibleConvs.map((c) => c.id);

  // Batch: unread counts per conversation in one query (not N+1)
  const unreadRows = await db
    .select({ conversationId: messagesTable.conversationId, value: count() })
    .from(messagesTable)
    .where(
      and(
        inArray(messagesTable.conversationId, convIds),
        eq(messagesTable.isRead, false),
        ne(messagesTable.senderId, currentUserId),
      ),
    )
    .groupBy(messagesTable.conversationId);
  const unreadMap = new Map(unreadRows.map((r) => [r.conversationId, r.value]));

  // Batch: most-recent message per conversation in one query
  // Fetch recent messages ordered desc, pick first seen per conversation_id
  const recentMessages = await db
    .selectDistinctOn([messagesTable.conversationId])
    .from(messagesTable)
    .where(inArray(messagesTable.conversationId, convIds))
    .orderBy(messagesTable.conversationId, desc(messagesTable.id));

  const lastMsgMap = new Map<number, (typeof recentMessages)[0]>();
  for (const msg of recentMessages) {
    if (!lastMsgMap.has(msg.conversationId)) {
      lastMsgMap.set(msg.conversationId, msg);
    }
  }

  const result = visibleConvs.map((conv) => {
    const otherId =
      conv.user1Id === currentUserId ? conv.user2Id : conv.user1Id;
    const otherUser = userMap.get(otherId)!;
    const lastMsg = lastMsgMap.get(conv.id);
    return {
      id: conv.id,
      otherUser: formatUserProfile(otherUser),
      lastMessage: lastMsg?.content ?? null,
      unreadCount: unreadMap.get(conv.id) ?? 0,
      updatedAt: conv.updatedAt.toISOString(),
    };
  });

  res.json(ListConversationsResponse.parse(result));
});

router.get("/conversations/:id/messages", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const pathParams = GetMessagesParams.safeParse(req.params);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  // Verify current user is a member of this conversation
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(
      and(
        eq(conversationsTable.id, pathParams.data.id),
        or(
          eq(conversationsTable.user1Id, currentUserId),
          eq(conversationsTable.user2Id, currentUserId),
        ),
      ),
    );

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const otherUserId =
    conv.user1Id === currentUserId ? conv.user2Id : conv.user1Id;
  const [peer] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.id, otherUserId), isNull(usersTable.deletedAt)));
  if (!peer || (await areUsersBlocked(currentUserId, otherUserId))) {
    res.status(404).json({ error: "Conversation unavailable" });
    return;
  }
  const before =
    req.query.before === undefined ? undefined : Number(req.query.before);
  if (before !== undefined && (!Number.isSafeInteger(before) || before < 1)) {
    res.status(400).json({ error: "Invalid page cursor" });
    return;
  }
  const messages = (
    await db
      .select()
      .from(messagesTable)
      .where(
        and(
          eq(messagesTable.conversationId, conv.id),
          before ? lt(messagesTable.id, before) : undefined,
        ),
      )
      .orderBy(desc(messagesTable.id))
      .limit(50)
  ).reverse();
  const unread = messages.filter(
    (m) => m.senderId === otherUserId && !m.isRead,
  );
  if (unread.length)
    await db
      .update(messagesTable)
      .set({ isRead: true })
      .where(
        inArray(
          messagesTable.id,
          unread.map((m) => m.id),
        ),
      );

  res.json(
    GetMessagesResponse.parse(
      messages.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        content: m.content,
        isRead: m.isRead,
        createdAt: m.createdAt.toISOString(),
      })),
    ),
  );
});

router.post("/conversations/:id/messages", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const pathParams = SendMessageParams.safeParse(req.params);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  // Verify current user is a member of this conversation
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(
      and(
        eq(conversationsTable.id, pathParams.data.id),
        or(
          eq(conversationsTable.user1Id, currentUserId),
          eq(conversationsTable.user2Id, currentUserId),
        ),
      ),
    );

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // Block check — prevent messaging between blocked users
  const otherUserId =
    conv.user1Id === currentUserId ? conv.user2Id : conv.user1Id;

  // Use the length-capped body schema
  const bodyParsed = SafeSendMessageBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: bodyParsed.error.message });
    return;
  }

  const message = await db.transaction(async (tx) => {
    // Serialize sends against account deletion and either direction of blocking.
    const active = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(
        and(
          inArray(usersTable.id, [currentUserId, otherUserId]),
          isNull(usersTable.deletedAt),
        ),
      )
      .orderBy(usersTable.id)
      .for("share");
    if (
      active.length !== 2 ||
      (await areUsersBlocked(currentUserId, otherUserId, tx))
    )
      return null;
    const [message] = await tx
      .insert(messagesTable)
      .values({
        conversationId: pathParams.data.id,
        senderId: currentUserId,
        content: bodyParsed.data.content,
        isRead: false,
      })
      .returning();

    // Update conversation updatedAt
    await tx
      .update(conversationsTable)
      .set({ updatedAt: new Date() })
      .where(eq(conversationsTable.id, pathParams.data.id));

    await notify(tx, {
      userId: otherUserId,
      actorId: currentUserId,
      type: "message",
      message: "You have a new direct message",
    });
    return message;
  });
  if (!message) {
    res.status(403).json({ error: "You cannot message this user" });
    return;
  }
  res.status(201).json(
    SendMessageResponse.parse({
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      content: message.content,
      isRead: message.isRead,
      createdAt: message.createdAt.toISOString(),
    }),
  );
});

export default router;
