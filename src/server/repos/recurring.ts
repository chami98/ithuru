import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import type { Tx } from "@/db/client";
import { accounts, categories, dismissedSuggestions, occurrences, recurringRules, transactions } from "@/db/schema";
import { toDecimalString } from "@/domain/money";
import { dueDates, type Frequency } from "@/domain/recurrence";
import { addDays } from "@/domain/text";
import { NotFoundError, withUser } from "./context";
import { writeTransaction } from "./transactions";

export type RuleInput = {
  name: string;
  kind: "expense" | "income" | "transfer";
  accountId: string;
  toAccountId: string | null;
  amountMinor: bigint;
  categoryId: string | null;
  frequency: Frequency;
  interval: number;
  anchorDate: string;
  endDate: string | null;
  autoPost: boolean;
};

async function checkOwnership(tx: Tx, userId: string, input: RuleInput) {
  for (const accountId of [input.accountId, input.toAccountId]) {
    if (!accountId) continue;
    const [found] = await tx.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.userId, userId), eq(accounts.id, accountId)));
    if (!found) throw new NotFoundError("Account");
  }
  if (input.categoryId) {
    const [found] = await tx
      .select({ kind: categories.kind })
      .from(categories)
      .where(and(eq(categories.userId, userId), eq(categories.id, input.categoryId)));
    if (!found || found.kind !== input.kind) throw new NotFoundError("Category");
  }
}

/** Posted only while its transaction still exists, so deleting the payment makes the bill due again. */
const effectiveState = sql<"due" | "posted" | "skipped">`case
  when ${occurrences.state} = 'posted' and ${transactions.deletedAt} is not null then 'due'
  else ${occurrences.state}::text end`;

async function post(tx: Tx, userId: string, occurrenceId: string, date: string, amountMinor?: bigint) {
  const [row] = await tx
    .select({ rule: recurringRules, state: effectiveState })
    .from(occurrences)
    .innerJoin(recurringRules, eq(recurringRules.id, occurrences.ruleId))
    .leftJoin(transactions, eq(transactions.id, occurrences.transactionId))
    .where(and(eq(occurrences.userId, userId), eq(occurrences.id, occurrenceId)));
  if (!row) throw new NotFoundError("Bill");
  if (row.state !== "due") return;
  const { rule } = row;
  const [account] = await tx.select({ currency: accounts.currency }).from(accounts).where(eq(accounts.id, rule.accountId));
  const transactionId = uuidv7();
  await writeTransaction(
    tx,
    userId,
    transactionId,
    {
      kind: rule.kind,
      date,
      accountId: rule.accountId,
      toAccountId: rule.toAccountId,
      amount: toDecimalString(amountMinor ?? rule.amountMinor, account!.currency),
      payee: rule.kind === "transfer" ? "" : rule.name,
      splits: rule.kind === "transfer" ? [] : [{ categoryId: rule.categoryId }],
    },
    { isNew: true, source: "recurring" },
  );
  await tx.update(occurrences).set({ state: "posted", transactionId }).where(eq(occurrences.id, occurrenceId));
}

export function recurringRepo(userId: string) {
  const ownRule = (id: string) => and(eq(recurringRules.userId, userId), eq(recurringRules.id, id));

  /** Fills in due dates for the year ahead. Safe to run any number of times. */
  async function generate(tx: Tx, today: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId + ":bills"}))`);
    const rules = await tx.select().from(recurringRules).where(eq(recurringRules.userId, userId));
    for (const rule of rules) {
      const rows = dueDates(rule, rule.anchorDate, addDays(today, 400))
        .slice(0, 500)
        .map((dueDate) => ({ id: uuidv7(), userId, ruleId: rule.id, dueDate }));
      if (rows.length) await tx.insert(occurrences).values(rows).onConflictDoNothing();
    }
  }

  return {
    rules: () =>
      withUser(userId, (tx) => tx.select().from(recurringRules).where(eq(recurringRules.userId, userId)).orderBy(asc(recurringRules.name))),

    /** Brings the schedule up to date, posting anything set to post itself. */
    refresh(today: string) {
      return withUser(userId, async (tx) => {
        await generate(tx, today);
        const ready = await tx
          .select({ id: occurrences.id, date: occurrences.dueDate })
          .from(occurrences)
          .innerJoin(recurringRules, eq(recurringRules.id, occurrences.ruleId))
          .where(and(eq(occurrences.userId, userId), eq(recurringRules.autoPost, true), eq(occurrences.state, "due"), sql`${occurrences.dueDate} <= ${today}`));
        for (const o of ready) await post(tx, userId, o.id, o.date);
      });
    },

    /** Everything due in the range, plus unpaid bills from before it when asked. */
    occurrences(from: string, to: string, { overdue = false } = {}) {
      return withUser(userId, (tx) =>
        tx
          .select({
            id: occurrences.id,
            ruleId: occurrences.ruleId,
            dueDate: occurrences.dueDate,
            state: effectiveState,
            name: recurringRules.name,
            kind: recurringRules.kind,
            amountMinor: recurringRules.amountMinor,
            categoryId: recurringRules.categoryId,
            accountId: recurringRules.accountId,
            toAccountId: recurringRules.toAccountId,
            currency: accounts.currency,
          })
          .from(occurrences)
          .innerJoin(recurringRules, eq(recurringRules.id, occurrences.ruleId))
          .innerJoin(accounts, eq(accounts.id, recurringRules.accountId))
          .leftJoin(transactions, eq(transactions.id, occurrences.transactionId))
          .where(
            and(
              eq(occurrences.userId, userId),
              sql`${occurrences.dueDate} <= ${to}`,
              overdue
                ? sql`(${occurrences.dueDate} >= ${from} or ${effectiveState} = 'due')`
                : sql`${occurrences.dueDate} >= ${from}`,
            ),
          )
          .orderBy(asc(occurrences.dueDate), asc(recurringRules.name)),
      );
    },

    save(id: string | null, input: RuleInput, today: string) {
      return withUser(userId, async (tx) => {
        await checkOwnership(tx, userId, input);
        const ruleId = id ?? uuidv7();
        if (id) {
          const rows = await tx.update(recurringRules).set(input).where(ownRule(id)).returning({ id: recurringRules.id });
          if (!rows.length) throw new NotFoundError("Bill");
          await tx.delete(occurrences).where(and(eq(occurrences.userId, userId), eq(occurrences.ruleId, id), eq(occurrences.state, "due")));
        } else {
          await tx.insert(recurringRules).values({ id: ruleId, userId, ...input });
        }
        await generate(tx, today);
        return ruleId;
      });
    },

    remove(id: string) {
      return withUser(userId, async (tx) => {
        const rows = await tx.delete(recurringRules).where(ownRule(id)).returning({ id: recurringRules.id });
        if (!rows.length) throw new NotFoundError("Bill");
      });
    },

    dismissed: () =>
      withUser(userId, async (tx) => {
        const rows = await tx.select().from(dismissedSuggestions).where(eq(dismissedSuggestions.userId, userId));
        return new Set(rows.map((r) => r.key));
      }),
    dismiss: (key: string) =>
      withUser(userId, async (tx) => {
        await tx.insert(dismissedSuggestions).values({ userId, key }).onConflictDoNothing();
      }),

    billTransactionIds(ids: string[]) {
      if (!ids.length) return Promise.resolve([] as string[]);
      return withUser(userId, async (tx) => {
        const rows = await tx
          .select({ id: occurrences.transactionId })
          .from(occurrences)
          .where(and(eq(occurrences.userId, userId), inArray(occurrences.transactionId, ids)));
        return rows.map((r) => r.id!);
      });
    },

    pay: (occurrenceId: string, date: string) => withUser(userId, (tx) => post(tx, userId, occurrenceId, date)),

    setSkipped(occurrenceId: string, skipped: boolean) {
      return withUser(userId, async (tx) => {
        const rows = await tx
          .update(occurrences)
          .set({ state: skipped ? "skipped" : "due", transactionId: null })
          .where(and(eq(occurrences.userId, userId), eq(occurrences.id, occurrenceId), // A bill whose payment was deleted is due again, so it can be skipped.
            sql`(${occurrences.state} <> 'posted' or exists (select 1 from transactions t
              where t.id = ${occurrences}.transaction_id and t.deleted_at is not null))`))
          .returning({ id: occurrences.id });
        if (!rows.length) throw new NotFoundError("Bill");
      });
    },
  };
}
