import {
  pgTable,
  text,
  serial,
  timestamp,
  integer,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const connectionsTable = pgTable(
  "connections",
  {
    id: serial("id").primaryKey(),
    fromUserId: integer("from_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    toUserId: integer("to_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    signalId: integer("signal_id").references(() => signalsTable.id, {
      onDelete: "cascade",
    }),
    status: text("status").notNull().default("pending"), // pending | accepted | rejected | passed
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("connections_from_user_id_idx").on(table.fromUserId),
    index("connections_to_user_id_idx").on(table.toUserId),
    // Prevent duplicate connection requests between the same pair
    unique("connections_pair_unique").on(table.fromUserId, table.toUserId),
  ],
);

export const insertConnectionSchema = createInsertSchema(connectionsTable).omit(
  { id: true, createdAt: true, updatedAt: true },
);
export type InsertConnection = z.infer<typeof insertConnectionSchema>;
export type Connection = typeof connectionsTable.$inferSelect;

export const signalsTable = pgTable("signals", {
  id: serial("id").primaryKey(),
  owner: integer("owner")
    .unique()
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  note: text("note").notNull(),
  party: text("party").notNull(),
  starts: timestamp("starts", { withTimezone: true }).notNull(),
  ends: timestamp("ends", { withTimezone: true }).notNull(),
  audience: text("audience").notNull(),
});
