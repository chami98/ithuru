import { timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const id = () => uuid("id").primaryKey();
export const userId = () =>
  uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
export const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
