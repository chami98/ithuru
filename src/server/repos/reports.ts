import "server-only";
import { sql } from "drizzle-orm";
import type { Line, Movement } from "@/domain/reports";
import { withUser } from "./context";

export function reportsRepo(userId: string) {
  return {
    /** Income and expense lines. Transfers have none, so they can never appear here. */
    lines(from: string, to: string): Promise<Line[]> {
      return withUser(userId, async (tx) => {
        const { rows } = await tx.execute<Record<string, string | null>>(sql`
          select t.id, t.date::text as date, t.kind, s.category_id, coalesce(p.name, '') as payee,
                 case when t.kind = 'expense' then -s.amount_minor else s.amount_minor end as amount, e.currency
          from splits s
          join transactions t on t.id = s.transaction_id
          join entries e on e.transaction_id = t.id
          left join payees p on p.id = t.payee_id
          where s.user_id = ${userId} and t.deleted_at is null and t.date between ${from} and ${to}
          order by t.date`);
        return rows.map((r) => ({
          transactionId: r.id!,
          date: r.date!,
          kind: r.kind as Line["kind"],
          categoryId: r.category_id ?? null,
          payee: r.payee ?? "",
          amountMinor: BigInt(r.amount!),
          currency: r.currency!,
        }));
      });
    },

    /** Every account movement up to a date, for balances over time. */
    movements(to: string): Promise<(Movement & { kind: string })[]> {
      return withUser(userId, async (tx) => {
        const { rows } = await tx.execute<Record<string, string>>(sql`
          select t.date::text as date, t.kind, e.amount_minor as amount, e.currency, e.account_id
          from entries e join transactions t on t.id = e.transaction_id
          where e.user_id = ${userId} and t.deleted_at is null and t.date <= ${to}
          order by t.date`);
        return rows.map((r) => ({
          date: r.date!,
          kind: r.kind!,
          amountMinor: BigInt(r.amount!),
          currency: r.currency!,
          accountId: r.account_id!,
        }));
      });
    },
  };
}
