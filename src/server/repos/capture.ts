import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import type { Tx } from "@/db/client";
import { accounts, categories, categoryMemory, importBatches, importProfiles, rules, transactions } from "@/db/schema";
import { categoryLabel } from "@/domain/categories";
import { looksLikeDuplicate } from "@/domain/duplicates";
import { mapRows, type ImportRow, type Mapping } from "@/domain/import";
import { toDecimalString } from "@/domain/money";
import { applyRules } from "@/domain/rules";
import { addDays, memoryTokens, normalizeName } from "@/domain/text";
import { NotFoundError, withUser } from "./context";
import { writeTransaction } from "./transactions";

export type RuleInput = { contains: string; categoryId: string | null; payee: string; tag: string; priority: number };

export function captureRepo(userId: string) {
  const ownAccount = async (tx: Tx, id: string) => {
    const [account] = await tx.select().from(accounts).where(and(eq(accounts.userId, userId), eq(accounts.id, id)));
    if (!account) throw new NotFoundError("Account");
    return account;
  };

  /** Maps the file and works out, for each row, its category and whether it is already recorded. */
  async function prepare(tx: Tx, accountId: string, data: string[][], mapping: Mapping) {
    const account = await ownAccount(tx, accountId);
    const { rows, errors } = mapRows(data, mapping, account.currency);
    const allCategories = await tx.select().from(categories).where(eq(categories.userId, userId));
    const allRules = await tx.select().from(rules).where(eq(rules.userId, userId));
    const memory = await tx.select().from(categoryMemory).where(eq(categoryMemory.userId, userId));

    let existing: { date: string; accountId: string; amountMinor: bigint; payee: string }[] = [];
    if (rows.length) {
      const dates = rows.map((r) => r.date).sort();
      const found = await tx.execute<{ date: string; amount: string; payee: string }>(sql`
        select t.date::text as date, e.amount_minor as amount, coalesce(p.name, t.note) as payee
        from entries e join transactions t on t.id = e.transaction_id left join payees p on p.id = t.payee_id
        where e.user_id = ${userId} and e.account_id = ${accountId} and t.deleted_at is null
          and t.date between ${addDays(dates[0]!, -2)} and ${addDays(dates.at(-1)!, 2)}`);
      existing = found.rows.map((r) => ({ date: r.date, accountId, amountMinor: BigInt(r.amount), payee: r.payee }));
    }

    const prepared = rows.map((row: ImportRow) => {
      const kind: "expense" | "income" = row.amountMinor < 0n ? "expense" : "income";
      const rule = applyRules(`${row.payee} ${row.note}`, kind, allRules, allCategories);
      const wanted = normalizeName(row.categoryName);
      const named = wanted
        ? allCategories.find(
            (c) => c.kind === kind && (normalizeName(c.name) === wanted || normalizeName(categoryLabel(c.id, allCategories)) === wanted),
          )
        : undefined;
      const tokens = memoryTokens(row.payee, row.note);
      const learned = memory
        .filter((m) => tokens.includes(m.token) && allCategories.some((c) => c.id === m.categoryId && c.kind === kind))
        .sort((a, b) => b.count - a.count)[0]?.categoryId;

      // Each existing transaction can explain only one row, so two equal purchases stay two.
      const at = existing.findIndex((e) => looksLikeDuplicate(e, { ...row, accountId }));
      if (at >= 0) existing.splice(at, 1);
      return {
        ...row,
        kind,
        payee: rule?.payee || row.payee,
        tags: rule?.tag ? [rule.tag] : [],
        categoryId: rule?.categoryId ?? named?.id ?? learned ?? null,
        duplicate: at >= 0,
      };
    });
    return { account, rows: prepared, errors, categories: allCategories };
  }

  return {
    preview(accountId: string, data: string[][], mapping: Mapping) {
      return withUser(userId, async (tx) => {
        const { account, rows, errors, categories: all } = await prepare(tx, accountId, data, mapping);
        return {
          currency: account.currency,
          errors,
          rows: rows.map((r) => ({
            line: r.line,
            date: r.date,
            amountMinor: r.amountMinor,
            payee: r.payee,
            category: r.categoryId ? categoryLabel(r.categoryId, all) : "",
            duplicate: r.duplicate,
          })),
        };
      });
    },

    /** All rows or none. The same batch id twice imports once. */
    commit(input: { batchId: string; accountId: string; fileName: string; data: string[][]; mapping: Mapping; lines: number[] }) {
      return withUser(userId, async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.batchId}))`);
        const [done] = await tx
          .select()
          .from(importBatches)
          .where(and(eq(importBatches.userId, userId), eq(importBatches.id, input.batchId)));
        if (done) return done.rowCount;
        const { account, rows } = await prepare(tx, input.accountId, input.data, input.mapping);
        const wanted = new Set(input.lines);
        const chosen = rows.filter((r) => wanted.has(r.line));
        await tx.insert(importBatches).values({
          id: input.batchId,
          userId,
          accountId: account.id,
          fileName: input.fileName,
          rowCount: chosen.length,
        });
        for (const row of chosen) {
          const amount = row.amountMinor < 0n ? -row.amountMinor : row.amountMinor;
          await writeTransaction(
            tx,
            userId,
            uuidv7(),
            {
              kind: row.kind,
              date: row.date,
              accountId: account.id,
              amount: toDecimalString(amount, account.currency),
              payee: row.payee,
              note: row.note,
              tags: row.tags,
              splits: [{ categoryId: row.categoryId }],
            },
            { isNew: true, source: "import", importBatchId: input.batchId, tokens: [] },
          );
        }
        await tx
          .insert(importProfiles)
          .values({ userId, accountId: account.id, mapping: input.mapping })
          .onConflictDoUpdate({ target: [importProfiles.userId, importProfiles.accountId], set: { mapping: input.mapping } });
        return chosen.length;
      });
    },

    mapping(accountId: string) {
      return withUser(userId, async (tx) => {
        const [row] = await tx
          .select()
          .from(importProfiles)
          .where(and(eq(importProfiles.userId, userId), eq(importProfiles.accountId, accountId)));
        return (row?.mapping as Mapping | undefined) ?? null;
      });
    },

    batches: () =>
      withUser(userId, (tx) =>
        tx
          .select({
            id: importBatches.id,
            fileName: importBatches.fileName,
            rowCount: importBatches.rowCount,
            createdAt: importBatches.createdAt,
            undoneAt: importBatches.undoneAt,
            account: accounts.name,
          })
          .from(importBatches)
          .innerJoin(accounts, eq(accounts.id, importBatches.accountId))
          .where(eq(importBatches.userId, userId))
          .orderBy(desc(importBatches.createdAt))
          .limit(20),
      ),

    undo(batchId: string) {
      return withUser(userId, async (tx) => {
        const rows = await tx
          .update(importBatches)
          .set({ undoneAt: new Date() })
          .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId)))
          .returning();
        if (!rows.length) throw new NotFoundError("Import");
        await tx
          .update(transactions)
          .set({ deletedAt: new Date() })
          .where(and(eq(transactions.userId, userId), eq(transactions.importBatchId, batchId), isNull(transactions.deletedAt)));
      });
    },

    rules: () => withUser(userId, (tx) => tx.select().from(rules).where(eq(rules.userId, userId)).orderBy(asc(rules.priority), asc(rules.contains))),

    addRule(input: RuleInput) {
      return withUser(userId, async (tx) => {
        await tx.insert(rules).values({ id: uuidv7(), userId, ...input });
      });
    },

    removeRule(id: string) {
      return withUser(userId, async (tx) => {
        const rows = await tx.delete(rules).where(and(eq(rules.userId, userId), eq(rules.id, id))).returning({ id: rules.id });
        if (!rows.length) throw new NotFoundError("Rule");
      });
    },
  };
}
