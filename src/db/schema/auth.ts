import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** One row per person. Sign-in itself lives in Firebase; this maps it to the id that owns the data. */
export const user = pgTable("auth_user", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  firebaseUid: text("firebase_uid").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
