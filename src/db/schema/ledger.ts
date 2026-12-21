import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, id, userId } from "./common";

export const accountType = pgEnum("account_type", ["cash", "bank", "credit_card", "savings", "loan"]);
export const txKind = pgEnum("tx_kind", ["expense", "income", "transfer", "opening", "adjustment"]);
export const txStatus = pgEnum("tx_status", ["pending", "cleared", "reconciled"]);
export const categoryKind = pgEnum("category_kind", ["expense", "income"]);

export const userSettings = pgTable(
  "user_settings",
  {
    userId: userId().primaryKey(),
    baseCurrency: text("base_currency").notNull().default("LKR"),
    timezone: text("timezone").notNull().default("Asia/Colombo"),
    monthStartDay: integer("month_start_day").notNull().default(1),
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    /** Where first-time setup was left. Finished when onboardedAt is set. */
    onboardingStep: text("onboarding_step").notNull().default("welcome"),
    tourPending: boolean("tour_pending").notNull().default(false),
  },
  (t) => [check("month_start_day_range", sql`${t.monthStartDay} between 1 and 28`)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    type: accountType("type").notNull(),
    currency: text("currency").notNull(),
    includeInSafe: boolean("include_in_safe").notNull(),
    aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
    creditLimitMinor: bigint("credit_limit_minor", { mode: "bigint" }),
    statementDay: integer("statement_day"),
    dueDay: integer("due_day"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("accounts_owner_key").on(t.userId, t.id),
    // Lets entries reference (account, currency) so they can never disagree.
    unique("accounts_currency_key").on(t.userId, t.id, t.currency),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    userId: userId(),
    parentId: uuid("parent_id"),
    name: text("name").notNull(),
    kind: categoryKind("kind").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("categories_owner_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.parentId], foreignColumns: [t.userId, t.id] }),
  ],
);

export const payees = pgTable(
  "payees",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique("payees_owner_key").on(t.userId, t.id), unique().on(t.userId, t.normalizedName)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: id(),
    userId: userId(),
    kind: txKind("kind").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    payeeId: uuid("payee_id"),
    note: text("note").notNull().default(""),
    status: txStatus("status").notNull().default("cleared"),
    source: text("source").notNull().default("manual"),
    importBatchId: uuid("import_batch_id"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("transactions_owner_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.payeeId], foreignColumns: [payees.userId, payees.id] }),
    index().on(t.userId, t.date),
  ],
);

export const entries = pgTable(
  "entries",
  {
    id: id(),
    userId: userId(),
    transactionId: uuid("transaction_id").notNull(),
    accountId: uuid("account_id").notNull(),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: text("currency").notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.userId, t.transactionId],
      foreignColumns: [transactions.userId, transactions.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.userId, t.accountId, t.currency],
      foreignColumns: [accounts.userId, accounts.id, accounts.currency],
    }).onDelete("cascade"),
    index().on(t.userId, t.accountId),
    index().on(t.transactionId),
  ],
);

export const splits = pgTable(
  "splits",
  {
    id: id(),
    userId: userId(),
    transactionId: uuid("transaction_id").notNull(),
    categoryId: uuid("category_id"),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    note: text("note").notNull().default(""),
  },
  (t) => [
    foreignKey({
      columns: [t.userId, t.transactionId],
      foreignColumns: [transactions.userId, transactions.id],
    }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.categoryId], foreignColumns: [categories.userId, categories.id] }),
    index().on(t.transactionId),
    index().on(t.userId, t.categoryId),
  ],
);
