import { db, reportsTable } from "@workspace/db";
import { and, inArray } from "drizzle-orm";

export async function restricted(
  ids: number[],
  client: Pick<typeof db, "select"> = db,
) {
  const [match] = await client
    .select({ id: reportsTable.id })
    .from(reportsTable)
    .where(
      and(
        inArray(reportsTable.subjectId, ids),
        inArray(reportsTable.status, ["restricted", "appealed", "upheld"]),
      ),
    )
    .limit(1);
  return Boolean(match);
}
