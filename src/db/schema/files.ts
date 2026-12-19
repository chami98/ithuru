import { customType, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { userId } from "./common";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** Receipt bytes, kept beside the data so they are covered by the same row-level security. */
export const attachmentFiles = pgTable(
  "attachment_files",
  { userId: userId(), id: uuid("id").notNull(), data: bytea("data").notNull() },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);
