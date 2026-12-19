import { boolean, date, foreignKey, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid, bigint } from "drizzle-orm/pg-core";
import { createdAt, id, userId } from "./common";
import { accounts, categories, transactions } from "./ledger";

export const frequency = pgEnum("frequency", ["weekly", "monthly", "yearly"]);
export const budgetPeriod = pgEnum("budget_period", ["weekly", "monthly", "yearly", "once"]);
export const occurrenceState = pgEnum("occurrence_state", ["due", "posted", "skipped"]);
const money = (name: string) => bigint(name, { mode: "bigint" });
const day = (name: string) => date(name, { mode: "string" });

export const recurringRules = pgTable(
  "recurring_rules",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    kind: text("kind").$type<"expense" | "income" | "transfer">().notNull(),
    accountId: uuid("account_id").notNull(),
    toAccountId: uuid("to_account_id"),
    amountMinor: money("amount_minor").notNull(),
    categoryId: uuid("category_id"),
    frequency: frequency("frequency").notNull(),
    interval: integer("interval").notNull().default(1),
    anchorDate: day("anchor_date").notNull(),
    endDate: day("end_date"),
    autoPost: boolean("auto_post").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    unique("recurring_rules_owner_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.accountId], foreignColumns: [accounts.userId, accounts.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.toAccountId], foreignColumns: [accounts.userId, accounts.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.categoryId], foreignColumns: [categories.userId, categories.id] }),
  ],
);

export const occurrences = pgTable(
  "occurrences",
  {
    id: id(),
    userId: userId(),
    ruleId: uuid("rule_id").notNull(),
    dueDate: day("due_date").notNull(),
    state: occurrenceState("state").notNull().default("due"),
    transactionId: uuid("transaction_id"),
  },
  (t) => [
    unique().on(t.ruleId, t.dueDate),
    foreignKey({ columns: [t.userId, t.ruleId], foreignColumns: [recurringRules.userId, recurringRules.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.transactionId], foreignColumns: [transactions.userId, transactions.id] }).onDelete("cascade"),
    index().on(t.userId, t.dueDate),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    period: budgetPeriod("period").notNull(),
    amountMinor: money("amount_minor").notNull(),
    currency: text("currency").notNull(),
    startDate: day("start_date").notNull(),
    endDate: day("end_date"),
    rollover: boolean("rollover").notNull().default(false),
    reservesMoney: boolean("reserves_money").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [unique("budgets_owner_key").on(t.userId, t.id)],
);

export const budgetCategories = pgTable(
  "budget_categories",
  { userId: userId(), budgetId: uuid("budget_id").notNull(), categoryId: uuid("category_id").notNull() },
  (t) => [
    primaryKey({ columns: [t.budgetId, t.categoryId] }),
    foreignKey({ columns: [t.userId, t.budgetId], foreignColumns: [budgets.userId, budgets.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.categoryId], foreignColumns: [categories.userId, categories.id] }).onDelete("cascade"),
  ],
);

export const budgetAlerts = pgTable(
  "budget_alerts",
  {
    userId: userId(),
    budgetId: uuid("budget_id").notNull(),
    periodStart: day("period_start").notNull(),
    threshold: integer("threshold").notNull(),
    firedAt: timestamp("fired_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.budgetId, t.periodStart, t.threshold] }),
    foreignKey({ columns: [t.userId, t.budgetId], foreignColumns: [budgets.userId, budgets.id] }).onDelete("cascade"),
  ],
);

export const goals = pgTable(
  "goals",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    targetMinor: money("target_minor").notNull(),
    currency: text("currency").notNull(),
    targetDate: day("target_date"),
    linkedAccountId: uuid("linked_account_id"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("goals_owner_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.linkedAccountId], foreignColumns: [accounts.userId, accounts.id] }),
  ],
);

export const goalContributions = pgTable(
  "goal_contributions",
  {
    id: id(),
    userId: userId(),
    goalId: uuid("goal_id").notNull(),
    amountMinor: money("amount_minor").notNull(),
    date: day("date").notNull(),
    /** Null when money is set aside where it already is. */
    transactionId: uuid("transaction_id"),
  },
  (t) => [
    foreignKey({ columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.transactionId], foreignColumns: [transactions.userId, transactions.id] }).onDelete("cascade"),
    index().on(t.goalId),
  ],
);

export const exchangeRates = pgTable(
  "exchange_rates",
  { userId: userId(), currency: text("currency").notNull(), rateE8: bigint("rate_e8", { mode: "bigint" }).notNull() },
  (t) => [primaryKey({ columns: [t.userId, t.currency] })],
);

/** Subscription suggestions the person has turned down. */
export const dismissedSuggestions = pgTable(
  "dismissed_suggestions",
  { userId: userId(), key: text("key").notNull() },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);
