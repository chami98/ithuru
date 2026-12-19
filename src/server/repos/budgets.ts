import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import type { Tx } from "@/db/client";
import { budgetAlerts, budgetCategories, budgets, categories } from "@/db/schema";
import { budgetProgress, crossedThresholds, type Spend } from "@/domain/budgets";
import { withDescendants } from "@/domain/categories";
import { periodFor, type BudgetPeriod } from "@/domain/periods";
import { addDays } from "@/domain/text";
import { NotFoundError, withUser } from "./context";

export type BudgetInput = {
  name: string;
  period: BudgetPeriod;
  amountMinor: bigint;
  currency: string;
  startDate: string;
  endDate: string | null;
  rollover: boolean;
  reservesMoney: boolean;
  categoryIds: string[];
};

export class OverlappingBudgetError extends Error {}

type CategoryRow = typeof categories.$inferSelect;
const cover = (ids: string[], all: CategoryRow[]) => new Set(ids.flatMap((id) => withDescendants(id, all)));

/** Two reserving budgets may only share categories when one sits wholly inside the other. */
function conflicts(a: Set<string>, b: Set<string>) {
  const shared = [...a].filter((id) => b.has(id)).length;
  return shared > 0 && !(shared < a.size && shared === b.size) && !(shared < b.size && shared === a.size);
}

export function budgetsRepo(userId: string) {
  const own = (id: string) => and(eq(budgets.userId, userId), eq(budgets.id, id));

  async function read(tx: Tx) {
    const rows = await tx.select().from(budgets).where(eq(budgets.userId, userId)).orderBy(asc(budgets.name));
    const links = await tx.select().from(budgetCategories).where(eq(budgetCategories.userId, userId));
    return rows.map((b) => ({ ...b, categoryIds: links.filter((l) => l.budgetId === b.id).map((l) => l.categoryId) }));
  }

  /** Expense lines in one currency, flagged when they paid a recurring bill. */
  async function spending(tx: Tx, currency: string) {
    const { rows } = await tx.execute<{ date: string; amount: string; category_id: string | null; from_bill: boolean }>(sql`
      select t.date::text as date, -s.amount_minor as amount, s.category_id,
             exists (select 1 from occurrences o where o.transaction_id = t.id) as from_bill
      from splits s
      join transactions t on t.id = s.transaction_id
      join entries e on e.transaction_id = t.id
      where s.user_id = ${userId} and t.kind = 'expense' and t.deleted_at is null and e.currency = ${currency}`);
    return rows.map((r) => ({ date: r.date, amountMinor: BigInt(r.amount), categoryId: r.category_id, fromBill: r.from_bill }));
  }

  async function withSpend(tx: Tx) {
    const list = await read(tx);
    const all = await tx.select().from(categories).where(eq(categories.userId, userId));
    const byCurrency = new Map<string, Awaited<ReturnType<typeof spending>>>();
    const result = [];
    for (const budget of list) {
      if (!byCurrency.has(budget.currency)) byCurrency.set(budget.currency, await spending(tx, budget.currency));
      const covered = cover(budget.categoryIds, all);
      const spend: Spend[] = byCurrency
        .get(budget.currency)!
        .filter((s) => budget.categoryIds.length === 0 || (s.categoryId !== null && covered.has(s.categoryId)));
      result.push({ budget, covered, spend });
    }
    return result;
  }

  return {
    list: () => withUser(userId, read),

    /** Budgets with what has been spent against each one. */
    withSpend: () => withUser(userId, withSpend),

    async get(id: string) {
      const found = (await withUser(userId, withSpend)).find((b) => b.budget.id === id);
      if (!found) throw new NotFoundError("Budget");
      return found;
    },

    save(id: string | null, input: BudgetInput) {
      return withUser(userId, async (tx) => {
        const all = await tx.select().from(categories).where(eq(categories.userId, userId));
        if (input.categoryIds.some((c) => !all.some((a) => a.id === c && a.kind === "expense"))) {
          throw new NotFoundError("Category");
        }
        const reserves = input.reservesMoney && input.categoryIds.length > 0;
        if (reserves) {
          const mine = cover(input.categoryIds, all);
          for (const other of await read(tx)) {
            if (other.id === id || !other.reservesMoney || other.currency !== input.currency) continue;
            if (conflicts(mine, cover(other.categoryIds, all))) {
              throw new OverlappingBudgetError(`“${other.name}” already reserves money for one of these categories`);
            }
          }
        }
        const { categoryIds, ...values } = { ...input, reservesMoney: reserves };
        const budgetId = id ?? uuidv7();
        if (id) {
          const rows = await tx.update(budgets).set(values).where(own(id)).returning({ id: budgets.id });
          if (!rows.length) throw new NotFoundError("Budget");
          await tx.delete(budgetCategories).where(and(eq(budgetCategories.userId, userId), eq(budgetCategories.budgetId, id)));
        } else {
          await tx.insert(budgets).values({ id: budgetId, userId, ...values });
        }
        if (categoryIds.length) {
          await tx.insert(budgetCategories).values(categoryIds.map((categoryId) => ({ userId, budgetId, categoryId })));
        }
        return budgetId;
      });
    },

    remove(id: string) {
      return withUser(userId, async (tx) => {
        const rows = await tx.delete(budgets).where(own(id)).returning({ id: budgets.id });
        if (!rows.length) throw new NotFoundError("Budget");
      });
    },

    /** Records thresholds crossed in the current period and returns only the new ones. */
    newAlerts(today: string, monthStartDay: number) {
      return withUser(userId, async (tx) => {
        const fired: { name: string; threshold: number }[] = [];
        for (const { budget, spend } of await withSpend(tx)) {
          const progress = budgetProgress(budget, spend, today, monthStartDay);
          if (today < progress.period.start || today > progress.period.end) continue;
          let highest = 0;
          for (const threshold of crossedThresholds(progress.percent)) {
            const rows = await tx
              .insert(budgetAlerts)
              .values({ userId, budgetId: budget.id, periodStart: progress.period.start, threshold })
              .onConflictDoNothing()
              .returning();
            if (rows.length) highest = threshold;
          }
          if (highest) fired.push({ name: budget.name, threshold: highest });
        }
        return fired;
      });
    },

    periodBefore(budget: { period: BudgetPeriod; startDate: string; endDate: string | null }, start: string, monthStartDay: number) {
      return periodFor(budget.period, addDays(start, -1), { monthStartDay, start: budget.startDate, end: budget.endDate });
    },
  };
}
