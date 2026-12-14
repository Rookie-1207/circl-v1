import { notify } from "./notify";
import { and, eq, gt, inArray, or } from "drizzle-orm";
import {
  db,
  activitiesTable as plans,
  activityParticipantsTable as members,
} from "@workspace/db";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Lock in activity order before modifying memberships, as in host approvals.
// Lock shared plans too so an approval racing the block is rechecked.
export async function releaseSeats(tx: Tx, userId: number, other?: number) {
  const guests = other === undefined ? [userId] : [userId, other];
  const rows = await tx
    .select({
      id: plans.id,
      host: plans.hostUserId,
      title: plans.title,
      status: plans.status,
    })
    .from(plans)
    .where(
      and(
        gt(plans.scheduledAt, new Date()),
        inArray(plans.status, ["open", "full"]),

        or(
          other === undefined ? eq(plans.hostUserId, userId) : undefined,
          inArray(
            plans.id,
            tx
              .select({ id: members.activityId })
              .from(members)
              .where(
                and(
                  inArray(members.userId, guests),
                  inArray(members.status, ["accepted", "pending"]),
                ),
              ),
          ),
        ),
      ),
    )
    .orderBy(plans.id)
    .for("update");
  for (const plan of rows) {
    if (other === undefined && plan.host === userId) {
      await tx
        .update(plans)
        .set({ status: "cancelled" })
        .where(eq(plans.id, plan.id));
      const recipients = await tx
        .select({ userId: members.userId })
        .from(members)
        .where(
          and(
            eq(members.activityId, plan.id),
            inArray(members.status, ["pending", "accepted"]),
          ),
        );
      for (const recipient of recipients) {
        await notify(
          tx,
          {
            userId: recipient.userId,
            actorId: userId,
            type: "activity",
            message: plan.title + " was cancelled by the host",
          },
          { omitActor: true },
        );
      }
      continue;
    }
    if (other !== undefined && !guests.includes(plan.host)) {
      // Never remove the other student's place in a third party's plan.
      const [peer] = await tx
        .select({ id: members.id })
        .from(members)
        .where(
          and(
            eq(members.activityId, plan.id),
            eq(members.userId, other),
            eq(members.status, "accepted"),
          ),
        );
      if (!peer) continue;
    }
    const guest = plan.host === userId && other !== undefined ? other : userId;
    const [removed] = await tx
      .delete(members)
      .where(
        and(
          eq(members.activityId, plan.id),
          eq(members.userId, guest),
          inArray(members.status, ["accepted", "pending"]),
        ),
      )
      .returning({ status: members.status });
    if (removed?.status === "accepted" && plan.status === "full")
      await tx
        .update(plans)
        .set({ status: "open" })
        .where(eq(plans.id, plan.id));
  }
}
