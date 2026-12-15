import { visible } from "./signals";
import { restricted } from "../lib/restrictions";
import { notify } from "../lib/notify";
import { Router, type IRouter } from "express";
import { eq, and, or, sql, inArray, ne } from "drizzle-orm";
import {
  db,
  connectionsTable,
  usersTable,
  conversationsTable,
} from "@workspace/db";
import { formatUserProfile } from "../lib/userProfile";
import { getBlockedUserIds, areUsersBlocked } from "../lib/blocks";
import {
  ListConnectionsQueryParams,
  ListConnectionsResponse,
  CreateConnectionBody,
  CreateConnectionResponse,
  UpdateConnectionParams,
  UpdateConnectionBody,
  UpdateConnectionResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/connections", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const params = ListConnectionsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { status } = params.data;

  await db.execute(
    sql`delete from connections c using signals s where c.signal_id=s.id and s.ends<=now() and (c.from_user_id=${currentUserId} or c.to_user_id=${currentUserId})`,
  );
  const connections = await db
    .select()
    .from(connectionsTable)
    .where(
      and(
        or(
          eq(connectionsTable.fromUserId, currentUserId),
          eq(connectionsTable.toUserId, currentUserId),
        ),
        or(
          ne(connectionsTable.status, "passed"),
          eq(connectionsTable.fromUserId, currentUserId),
        ),
        status ? eq(connectionsTable.status, status) : undefined,
      ),
    );

  // Fetch only the users referenced by these connections (not full table)
  const userIds = [
    ...new Set(connections.flatMap((c) => [c.fromUserId, c.toUserId])),
  ];
  const users =
    userIds.length > 0
      ? await db
          .select()
          .from(usersTable)
          .where(inArray(usersTable.id, userIds))
      : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  const blocked = await getBlockedUserIds(currentUserId);
  const result = connections
    .filter((c) =>
      [c.fromUserId, c.toUserId].every(
        (id) => !blocked.has(id) && !userMap.get(id)?.deletedAt,
      ),
    )
    .map((c) => ({
      id: c.id,
      fromUserId: c.fromUserId,
      toUserId: c.toUserId,
      status: c.status,
      fromUser: c.fromUserId
        ? formatUserProfile(userMap.get(c.fromUserId)!)
        : undefined,
      toUser: c.toUserId
        ? formatUserProfile(userMap.get(c.toUserId)!)
        : undefined,
      createdAt: c.createdAt.toISOString(),
    }));

  res.json(ListConnectionsResponse.parse(result));
});

router.post("/connections", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const parsed = CreateConnectionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { toUserId, action } = parsed.data;
  const status = action === "connect" ? "pending" : "passed";

  // Prevent self-connections
  if (toUserId === currentUserId) {
    res.status(400).json({ error: "Cannot connect with yourself" });
    return;
  }

  // Block check — silently treat as if the user doesn't exist
  if (await areUsersBlocked(currentUserId, toUserId)) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const created = await db.transaction(async (tx) => {
    // Both request directions acquire the same pair lock.
    await tx.execute(
      sql`select pg_advisory_xact_lock(${Math.min(currentUserId, toUserId)}::int, ${Math.max(currentUserId, toUserId)}::int)`,
    );
    if (
      (await areUsersBlocked(currentUserId, toUserId, tx)) ||
      (await restricted([currentUserId, toUserId], tx))
    )
      return;
    const signalId = req.body.signalId;
    let context = "";
    if (signalId !== undefined) {
      if (
        action !== "connect" ||
        !Number.isInteger(signalId) ||
        signalId < 1 ||
        signalId > 2147483647
      )
        return;
      const [signal] = (
        await tx.execute(
          sql`select s.category from signals s join users u on u.id=s.owner where s.id=${signalId} and s.owner=${toUserId} and ${visible(currentUserId)} for share of s`,
        )
      ).rows;
      if (!signal) return;
      context = " about your " + signal.category + " signal";
    }
    if (action === "connect") {
      // A private skip is not a rejection or a block.
      await tx
        .delete(connectionsTable)
        .where(
          and(
            eq(connectionsTable.status, "passed"),
            or(
              and(
                eq(connectionsTable.fromUserId, currentUserId),
                eq(connectionsTable.toUserId, toUserId),
              ),
              and(
                eq(connectionsTable.toUserId, currentUserId),
                eq(connectionsTable.fromUserId, toUserId),
              ),
            ),
          ),
        );
    }
    const [reverse] = await tx
      .select()
      .from(connectionsTable)
      .where(
        and(
          eq(connectionsTable.fromUserId, toUserId),
          eq(connectionsTable.toUserId, currentUserId),
        ),
      );
    if (reverse) return;
    const [target] = await tx
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, toUserId));
    if (!target || target.deletedAt) return;
    const [connection] = await tx
      .insert(connectionsTable)
      .values({
        fromUserId: currentUserId,
        toUserId,
        signalId,
        status,
      })
      .onConflictDoNothing({
        target: [connectionsTable.fromUserId, connectionsTable.toUserId],
      })
      .returning();

    if (!connection) {
      return;
    }

    // Fetch only the two involved users
    const [fromUser] = await tx
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, currentUserId));
    const [toUser] = await tx
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, toUserId));

    // Create notification for connect requests
    if (action === "connect") {
      await notify(tx, {
        userId: toUserId,
        type: "connection_request",
        message:
          `${fromUser?.name ?? "Someone"} wants to connect with you` + context,
        actorId: currentUserId,
      });
    }

    return { connection, fromUser, toUser };
  });
  if (!created) {
    res.status(409).json({ error: "Connection unavailable" });
    return;
  }
  const { connection, fromUser, toUser } = created;
  res.status(201).json(
    CreateConnectionResponse.parse({
      id: connection.id,
      fromUserId: connection.fromUserId,
      toUserId: connection.toUserId,
      status: connection.status,
      fromUser: fromUser ? formatUserProfile(fromUser) : undefined,
      toUser: toUser ? formatUserProfile(toUser) : undefined,
      createdAt: connection.createdAt.toISOString(),
    }),
  );
});

router.patch("/connections/:id", async (req, res): Promise<void> => {
  const currentUserId = req.auth.userId;

  const pathParams = UpdateConnectionParams.safeParse(req.params);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  const bodyParsed = UpdateConnectionBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: bodyParsed.error.message });
    return;
  }

  const connection = await db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(connectionsTable)
      .where(
        and(
          eq(connectionsTable.id, pathParams.data.id),
          eq(connectionsTable.toUserId, currentUserId),
        ),
      )
      .for("update");
    if (
      !request ||
      (await areUsersBlocked(currentUserId, request.fromUserId, tx))
    )
      return;
    if (request.status === bodyParsed.data.status) return request;
    if (
      bodyParsed.data.status === "accepted" &&
      (await restricted([currentUserId, request.fromUserId], tx))
    )
      return;
    if (
      request.signalId &&
      bodyParsed.data.status === "accepted" &&
      !(
        await tx.execute(
          sql`select 1 from signals s join users u on u.id=s.owner where s.id=${request.signalId} and ${visible(request.fromUserId)}`,
        )
      ).rows.length
    )
      return;
    // Only the recipient (toUserId) can accept/reject a connection
    const [connection] = await tx
      .update(connectionsTable)
      .set({ signalId: null, status: bodyParsed.data.status })
      .where(
        and(
          eq(connectionsTable.status, "pending"),
          eq(connectionsTable.id, pathParams.data.id),
          eq(connectionsTable.toUserId, currentUserId),
        ),
      )
      .returning();

    if (!connection) {
      return;
    }

    // If accepted, create a conversation and notify the requester
    if (bodyParsed.data.status === "accepted") {
      const existingConv = await tx
        .select()
        .from(conversationsTable)
        .where(
          or(
            and(
              eq(conversationsTable.user1Id, connection.fromUserId),
              eq(conversationsTable.user2Id, connection.toUserId),
            ),
            and(
              eq(conversationsTable.user1Id, connection.toUserId),
              eq(conversationsTable.user2Id, connection.fromUserId),
            ),
          ),
        );

      if (existingConv.length === 0) {
        await tx.insert(conversationsTable).values({
          user1Id: connection.fromUserId,
          user2Id: connection.toUserId,
        });
      }

      // Notify the requester
      const [acceptingUser] = await tx
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, currentUserId));

      await notify(tx, {
        userId: connection.fromUserId,
        type: "connection_accepted",
        message: `${acceptingUser?.name ?? "Someone"} accepted your connection request`,
        actorId: connection.toUserId,
      });
    }

    return connection;
  });
  if (!connection) {
    res.status(409).json({ error: "Request unavailable or already decided" });
    return;
  }
  // Fetch only the two involved users
  const involvedUserIds = [connection.fromUserId, connection.toUserId];
  const users = await db
    .select()
    .from(usersTable)
    .where(inArray(usersTable.id, involvedUserIds));
  const userMap = new Map(users.map((u) => [u.id, u]));

  res.json(
    UpdateConnectionResponse.parse({
      id: connection.id,
      fromUserId: connection.fromUserId,
      toUserId: connection.toUserId,
      status: connection.status,
      fromUser: formatUserProfile(userMap.get(connection.fromUserId)!),
      toUser: formatUserProfile(userMap.get(connection.toUserId)!),
      createdAt: connection.createdAt.toISOString(),
    }),
  );
});

export default router;

router.delete("/connections/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    res.sendStatus(400);
    return;
  }
  const removed = await db
    .delete(connectionsTable)
    .where(
      and(
        eq(connectionsTable.id, id),
        eq(connectionsTable.fromUserId, req.auth.userId),
        eq(connectionsTable.status, "pending"),
      ),
    )
    .returning();
  if (removed.length) res.status(204).end();
  else res.status(409).json({ error: "Pending invitation unavailable" });
});
