import "server-only";
import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { accounts, goalContributions, goals, transactions } from "@/db/schema";
import { toDecimalString } from "@/domain/money";
import { InvalidTransactionError } from "@/domain/transaction";
import { NotFoundError, withUser } from "./context";
import { writeTransaction } from "./transactions";

export type GoalInput = {
  name: string;
  targetMinor: bigint;
  currency: string;
  targetDate: string | null;
  linkedAccountId: string | null;
};

export function goalsRepo(userId: string) {
  const own = (id: string) => and(eq(goals.userId, userId), eq(goals.id, id));
  const ownAccount = (id: string) => and(eq(accounts.userId, userId), eq(accounts.id, id));
  /** Contributions whose transfer was deleted no longer count. */
  const live = or(isNull(goalContributions.transactionId), isNull(transactions.deletedAt));

  const list = () =>
    withUser(userId, async (tx) => {
      const rows = await tx.select().from(goals).where(eq(goals.userId, userId)).orderBy(asc(goals.name));
      const contributions = await tx
        .select({
          id: goalContributions.id,
          goalId: goalContributions.goalId,
          date: goalContributions.date,
          // A linked transfer is the truth, so editing it changes the goal too.
          amountMinor: sql<bigint>`coalesce((select e.amount_minor from entries e
            where e.transaction_id = ${goalContributions}.transaction_id and e.amount_minor > 0),
            ${goalContributions}.amount_minor)`.mapWith((v) => BigInt(v)),
          transactionId: goalContributions.transactionId,
        })
        .from(goalContributions)
        .leftJoin(transactions, eq(transactions.id, goalContributions.transactionId))
        .where(and(eq(goalContributions.userId, userId), live))
        .orderBy(desc(goalContributions.date), desc(goalContributions.id));
      return rows.map((g) => ({ ...g, contributions: contributions.filter((c) => c.goalId === g.id) }));
    });

  return {
    list,

    async get(id: string) {
      const goal = (await list()).find((g) => g.id === id);
      if (!goal) throw new NotFoundError("Goal");
      return goal;
    },

    save(id: string | null, input: GoalInput) {
      return withUser(userId, async (tx) => {
        if (input.linkedAccountId) {
          const [account] = await tx.select().from(accounts).where(ownAccount(input.linkedAccountId));
          if (!account) throw new NotFoundError("Account");
          if (account.currency !== input.currency) {
            throw new InvalidTransactionError("linkedAccountId", `Choose a ${input.currency} account`);
          }
        }
        if (!id) {
          const newId = uuidv7();
          await tx.insert(goals).values({ id: newId, userId, ...input });
          return newId;
        }
        const rows = await tx.update(goals).set(input).where(own(id)).returning({ id: goals.id });
        if (!rows.length) throw new NotFoundError("Goal");
        return id;
      });
    },

    /** Negative amounts take money back out. With `fromAccountId` a real transfer is recorded too. */
    contribute(goalId: string, input: { amountMinor: bigint; date: string; fromAccountId: string | null }) {
      return withUser(userId, async (tx) => {
        const [goal] = await tx.select().from(goals).where(own(goalId));
        if (!goal) throw new NotFoundError("Goal");
        let transactionId: string | null = null;
        if (input.fromAccountId) {
          if (!goal.linkedAccountId || goal.linkedAccountId === input.fromAccountId || input.amountMinor <= 0n) {
            throw new InvalidTransactionError("fromAccountId", "To move money, link the goal to a different account and add an amount above zero");
          }
          transactionId = uuidv7();
          await writeTransaction(
            tx,
            userId,
            transactionId,
            {
              kind: "transfer",
              date: input.date,
              accountId: input.fromAccountId,
              toAccountId: goal.linkedAccountId,
              amount: toDecimalString(input.amountMinor, goal.currency),
              note: `Saved for ${goal.name}`,
            },
            { isNew: true, source: "goal" },
          );
        }
        await tx.insert(goalContributions).values({ id: uuidv7(), userId, goalId, transactionId, amountMinor: input.amountMinor, date: input.date });
      });
    },

    removeContribution(id: string) {
      return withUser(userId, async (tx) => {
        const [row] = await tx
          .delete(goalContributions)
          .where(and(eq(goalContributions.userId, userId), eq(goalContributions.id, id)))
          .returning();
        if (!row) throw new NotFoundError("Contribution");
        if (row.transactionId) {
          await tx.update(transactions).set({ deletedAt: new Date() }).where(and(eq(transactions.userId, userId), eq(transactions.id, row.transactionId)));
        }
      });
    },

    remove(id: string) {
      return withUser(userId, async (tx) => {
        const rows = await tx.delete(goals).where(own(id)).returning({ id: goals.id });
        if (!rows.length) throw new NotFoundError("Goal");
      });
    },
  };
}
