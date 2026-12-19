import "server-only";
import { and, asc, desc, eq, getTableColumns, isNull, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { accounts, entries, transactions } from "@/db/schema";
import type { AccountDetails, NewAccount } from "@/domain/accounts";
import { parseCreditLimit } from "@/domain/accounts";
import { NotFoundError, withUser } from "./context";

export class InvalidCreditLimitError extends Error {}

function creditLimit(text: string, currency: string): bigint | null {
  const value = parseCreditLimit(text, currency);
  if (value === undefined) throw new InvalidCreditLimitError("Enter an amount like 100000");
  return value;
}

export function accountsRepo(userId: string) {
  /** Balance = sum of entries of live transactions dated today or earlier. */
  const balance = (today: string) =>
    sql<bigint>`coalesce((
      select sum(e.amount_minor) from entries e
      join transactions t on t.id = e.transaction_id
      where e.account_id = ${accounts}.id and e.user_id = ${userId}
        and t.deleted_at is null and t.date <= ${today}
    ), 0)`.mapWith((v) => BigInt(v));

  const own = (id: string) => and(eq(accounts.userId, userId), eq(accounts.id, id));

  return {
    list(today: string, { archived = false } = {}) {
      return withUser(userId, (tx) =>
        tx
          .select({ ...getTableColumns(accounts), balanceMinor: balance(today) })
          .from(accounts)
          .where(
            and(
              eq(accounts.userId, userId),
              archived ? sql`${accounts.archivedAt} is not null` : isNull(accounts.archivedAt),
            ),
          )
          .orderBy(asc(accounts.type), asc(accounts.name)),
      );
    },

    async get(id: string, today: string) {
      const [row] = await withUser(userId, (tx) =>
        tx.select({ ...getTableColumns(accounts), balanceMinor: balance(today) }).from(accounts).where(own(id)),
      );
      if (!row) throw new NotFoundError("Account");
      return row;
    },

    register(accountId: string, limit = 50) {
      return withUser(userId, (tx) =>
        tx
          .select({
            id: transactions.id,
            date: transactions.date,
            kind: transactions.kind,
            note: transactions.note,
            status: transactions.status,
            amountMinor: entries.amountMinor,
            currency: entries.currency,
          })
          .from(entries)
          .innerJoin(transactions, eq(transactions.id, entries.transactionId))
          .where(and(eq(entries.userId, userId), eq(entries.accountId, accountId), isNull(transactions.deletedAt)))
          .orderBy(desc(transactions.date), desc(transactions.createdAt))
          .limit(limit),
      );
    },

    async create(input: NewAccount, today: string) {
      const id = uuidv7();
      const limit = creditLimit(input.creditLimit, input.currency);
      await withUser(userId, async (tx) => {
        await tx.insert(accounts).values({
          id,
          userId,
          name: input.name,
          type: input.type,
          currency: input.currency,
          includeInSafe: input.includeInSafe,
          aliases: input.aliases,
          creditLimitMinor: input.type === "credit_card" ? limit : null,
          statementDay: input.type === "credit_card" ? input.statementDay : null,
          dueDay: input.type === "credit_card" || input.type === "loan" ? input.dueDay : null,
        });
        if (input.openingMinor !== 0n) {
          const transactionId = uuidv7();
          await tx.insert(transactions).values({ id: transactionId, userId, kind: "opening", date: today });
          await tx.insert(entries).values({
            id: uuidv7(),
            userId,
            transactionId,
            accountId: id,
            amountMinor: input.openingMinor,
            currency: input.currency,
          });
        }
      });
      return id;
    },

    async update(id: string, input: AccountDetails) {
      await withUser(userId, async (tx) => {
        const [current] = await tx.select().from(accounts).where(own(id));
        if (!current) throw new NotFoundError("Account");
        const card = current.type === "credit_card";
        await tx
          .update(accounts)
          .set({
            name: input.name,
            includeInSafe: input.includeInSafe,
            aliases: input.aliases,
            creditLimitMinor: card ? creditLimit(input.creditLimit, current.currency) : null,
            statementDay: card ? input.statementDay : null,
            dueDay: card || current.type === "loan" ? input.dueDay : null,
          })
          .where(own(id));
      });
    },

    async setArchived(id: string, archived: boolean) {
      const rows = await withUser(userId, (tx) =>
        tx
          .update(accounts)
          .set({ archivedAt: archived ? new Date() : null })
          .where(own(id))
          .returning({ id: accounts.id }),
      );
      if (rows.length === 0) throw new NotFoundError("Account");
    },
  };
}
