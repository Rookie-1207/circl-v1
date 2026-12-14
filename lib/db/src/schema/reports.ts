import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const reportsTable = pgTable(
  "reports",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    priority: integer("priority").notNull().default(0),
    reporterId: integer("reporter_id")
      .references(() => usersTable.id, { onDelete: "set null" }),
    // targetType: user | activity | message
    targetType: text("target_type").notNull(),
    targetId: integer("target_id").notNull(),
    reason: text("reason").notNull(),
    description: text("description"),
    // status: pending | reviewed | dismissed | actioned
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("reports_subject_status_idx").on(table.subjectId,table.status),
    index("reports_reporter_id_idx").on(table.reporterId),
    index("reports_target_type_target_id_idx").on(
      table.targetType,
      table.targetId,
    ),
    index("reports_status_idx").on(table.status),
    index("reports_created_at_idx").on(table.createdAt),
  ],
);

export const insertReportSchema = createInsertSchema(reportsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reportsTable.$inferSelect;

export const decisionsTable = pgTable("case_decisions", {
  id: serial("id").primaryKey(),
  reportId: integer("report_id")
    .notNull()
    .references(() => reportsTable.id, { onDelete: "cascade" }),
  actor: integer("actor").references(() => usersTable.id, {
    onDelete: "set null",
  }),
  state: text("state").notNull(),
  note: text("note").notNull(),
  at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
});
