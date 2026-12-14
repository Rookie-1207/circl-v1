import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { areUsersBlocked } from "./blocks";

export async function notify(
  tx: Pick<typeof db, "select" | "insert">,
  event: {
    activityId?: number;
    userId: number;
    actorId: number;
    message: string;
    type: "connection_request" | "connection_accepted" | "message" | "activity";
  },
  options?: { omitActor: boolean },
) {
  const [recipient] = await tx
    .select({
      muted: usersTable.mutedNotifications,
      deleted: usersTable.deletedAt,
    })
    .from(usersTable)
    .where(eq(usersTable.id, event.userId));
  if (!recipient || recipient.deleted || recipient.muted.includes(event.type))
    return;
  if (await areUsersBlocked(event.userId, event.actorId, tx)) return;
  await tx
    .insert(notificationsTable)
    .values(options?.omitActor ? { ...event, actorId: null } : event);
}
