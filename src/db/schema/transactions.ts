import { foreignKey, index, integer, jsonb, pgTable, primaryKey, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, userId } from "./common";
import { accounts, categories, transactions } from "./ledger";

export const tags = pgTable(
  "tags",
  { id: id(), userId: userId(), name: text("name").notNull() },
  (t) => [unique("tags_owner_key").on(t.userId, t.id), unique().on(t.userId, t.name)],
);

export const transactionTags = pgTable(
  "transaction_tags",
  { userId: userId(), transactionId: uuid("transaction_id").notNull(), tagId: uuid("tag_id").notNull() },
  (t) => [
    primaryKey({ columns: [t.transactionId, t.tagId] }),
    foreignKey({ columns: [t.userId, t.transactionId], foreignColumns: [transactions.userId, transactions.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.tagId], foreignColumns: [tags.userId, tags.id] }).onDelete("cascade"),
    index().on(t.userId, t.tagId),
  ],
);

export const attachments = pgTable(
  "attachments",
  {
    id: id(),
    userId: userId(),
    transactionId: uuid("transaction_id").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({ columns: [t.userId, t.transactionId], foreignColumns: [transactions.userId, transactions.id] }).onDelete("cascade"),
    index().on(t.transactionId),
  ],
);

export const templates = pgTable("templates", {
  id: id(),
  userId: userId(),
  name: text("name").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
});

export const savedViews = pgTable("saved_views", {
  id: id(),
  userId: userId(),
  name: text("name").notNull(),
  query: text("query").notNull(),
  createdAt: createdAt(),
});

export const categoryMemory = pgTable(
  "category_memory",
  {
    userId: userId(),
    token: text("token").notNull(),
    categoryId: uuid("category_id").notNull(),
    accountId: uuid("account_id").notNull(),
    count: integer("count").notNull().default(1),
    lastUsed: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.token, t.categoryId, t.accountId] }),
    foreignKey({ columns: [t.userId, t.categoryId], foreignColumns: [categories.userId, categories.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.accountId], foreignColumns: [accounts.userId, accounts.id] }).onDelete("cascade"),
  ],
);

/** Pairs the person has said are not duplicates. */
export const duplicateDismissals = pgTable(
  "duplicate_dismissals",
  { userId: userId(), first: uuid("first_id").notNull(), second: uuid("second_id").notNull() },
  (t) => [
    primaryKey({ columns: [t.first, t.second] }),
    foreignKey({ columns: [t.userId, t.first], foreignColumns: [transactions.userId, transactions.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.second], foreignColumns: [transactions.userId, transactions.id] }).onDelete("cascade"),
  ],
);
