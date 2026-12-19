import { foreignKey, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, userId } from "./common";
import { accounts, categories } from "./ledger";

export const importBatches = pgTable(
  "import_batches",
  {
    id: id(),
    userId: userId(),
    accountId: uuid("account_id").notNull(),
    fileName: text("file_name").notNull(),
    rowCount: integer("row_count").notNull(),
    createdAt: createdAt(),
    undoneAt: timestamp("undone_at", { withTimezone: true }),
  },
  (t) => [
    unique("import_batches_owner_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.accountId], foreignColumns: [accounts.userId, accounts.id] }).onDelete("cascade"),
  ],
);

/** The column mapping last used for an account. */
export const importProfiles = pgTable(
  "import_profiles",
  { userId: userId(), accountId: uuid("account_id").notNull(), mapping: jsonb("mapping").notNull() },
  (t) => [
    primaryKey({ columns: [t.userId, t.accountId] }),
    foreignKey({ columns: [t.userId, t.accountId], foreignColumns: [accounts.userId, accounts.id] }).onDelete("cascade"),
  ],
);

export const rules = pgTable(
  "rules",
  {
    id: id(),
    userId: userId(),
    contains: text("contains").notNull(),
    categoryId: uuid("category_id"),
    payee: text("payee").notNull().default(""),
    tag: text("tag").notNull().default(""),
    priority: integer("priority").notNull().default(100),
    createdAt: createdAt(),
  },
  (t) => [foreignKey({ columns: [t.userId, t.categoryId], foreignColumns: [categories.userId, categories.id] }).onDelete("cascade")],
);
