import "server-only";
import { and, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import type { Tx } from "@/db/client";
import {
  accounts,
  attachments,
  categories,
  categoryMemory,
  duplicateDismissals,
  entries,
  payees,
  splits,
  tags,
  transactions,
  transactionTags,
} from "@/db/schema";
import { findDuplicatePairs } from "@/domain/duplicates";
import { memoryTokens, normalizeName } from "@/domain/text";
import { InvalidTransactionError, toLines, transactionSchema, type TransactionInput } from "@/domain/transaction";
import { NotFoundError, withUser } from "./context";

export type ListFilters = {
  q?: string;
  from?: string;
  to?: string;
  accountId?: string;
  categoryIds?: string[];
  kind?: "expense" | "income" | "transfer" | "opening" | "adjustment";
  tagId?: string;
  status?: "pending" | "cleared" | "reconciled";
  minMinor?: bigint;
  maxMinor?: bigint;
  ids?: string[];
  limit?: number;
  offset?: number;
};

export type TransactionRow = Awaited<ReturnType<typeof readRows>>[number];

const likeEscape = (v: string) => `%${v.replace(/[\\%_]/g, "\\$&")}%`;

async function readRows(tx: Tx, userId: string, f: ListFilters) {
  const t = transactions;
  const where: (SQL | undefined)[] = [eq(t.userId, userId), isNull(t.deletedAt)];
  const entryExists = (cond: SQL) => sql`exists (select 1 from entries e where e.transaction_id = ${t}.id and ${cond})`;
  if (f.ids) where.push(f.ids.length ? inArray(t.id, f.ids) : sql`false`);
  if (f.from) where.push(sql`${t.date} >= ${f.from}`);
  if (f.to) where.push(sql`${t.date} <= ${f.to}`);
  if (f.kind) where.push(eq(t.kind, f.kind));
  if (f.status) where.push(eq(t.status, f.status));
  if (f.accountId) where.push(entryExists(sql`e.account_id = ${f.accountId}`));
  if (f.minMinor !== undefined) where.push(entryExists(sql`abs(e.amount_minor) >= ${f.minMinor}`));
  if (f.maxMinor !== undefined) where.push(entryExists(sql`abs(e.amount_minor) <= ${f.maxMinor}`));
  if (f.categoryIds?.length) {
    where.push(
      sql`exists (select 1 from splits s where s.transaction_id = ${t}.id and ${inArray(sql`s.category_id`, f.categoryIds)})`,
    );
  }
  if (f.tagId) where.push(sql`exists (select 1 from transaction_tags tt where tt.transaction_id = ${t}.id and tt.tag_id = ${f.tagId})`);
  if (f.q) {
    const like = likeEscape(f.q);
    where.push(sql`(${t}.note ilike ${like}
      or exists (select 1 from payees p where p.id = ${t}.payee_id and p.name ilike ${like})
      or exists (select 1 from splits s join categories c on c.id = s.category_id where s.transaction_id = ${t}.id and c.name ilike ${like})
      or exists (select 1 from transaction_tags tt join tags g on g.id = tt.tag_id where tt.transaction_id = ${t}.id and g.name ilike ${like}))`);
  }

  let query = tx
    .select({
      id: t.id,
      kind: t.kind,
      date: t.date,
      note: t.note,
      status: t.status,
      createdAt: t.createdAt,
      payee: payees.name,
    })
    .from(t)
    .leftJoin(payees, eq(payees.id, t.payeeId))
    .where(and(...where))
    .orderBy(desc(t.date), desc(t.createdAt), desc(t.id))
    .$dynamic();
  if (f.limit) query = query.limit(f.limit).offset(f.offset ?? 0);
  const headers = await query;
  if (headers.length === 0) return [];
  const ids = headers.map((h) => h.id);

  const lines = await tx
    .select({
      transactionId: entries.transactionId,
      accountId: entries.accountId,
      account: accounts.name,
      amountMinor: entries.amountMinor,
      currency: entries.currency,
    })
    .from(entries)
    .innerJoin(accounts, eq(accounts.id, entries.accountId))
    .where(and(eq(entries.userId, userId), inArray(entries.transactionId, ids)))
    .orderBy(entries.amountMinor);
  const parts = await tx
    .select({
      transactionId: splits.transactionId,
      categoryId: splits.categoryId,
      category: categories.name,
      amountMinor: splits.amountMinor,
    })
    .from(splits)
    .leftJoin(categories, eq(categories.id, splits.categoryId))
    .where(and(eq(splits.userId, userId), inArray(splits.transactionId, ids)))
    .orderBy(splits.id);
  const labels = await tx
    .select({ transactionId: transactionTags.transactionId, name: tags.name })
    .from(transactionTags)
    .innerJoin(tags, eq(tags.id, transactionTags.tagId))
    .where(and(eq(transactionTags.userId, userId), inArray(transactionTags.transactionId, ids)))
    .orderBy(tags.name);

  return headers.map((h) => ({
    ...h,
    payee: h.payee ?? "",
    entries: lines.filter((l) => l.transactionId === h.id),
    splits: parts.filter((p) => p.transactionId === h.id),
    tags: labels.filter((l) => l.transactionId === h.id).map((l) => l.name),
  }));
}

async function payeeId(tx: Tx, userId: string, name: string): Promise<string | null> {
  if (!name) return null;
  const [row] = await tx
    .insert(payees)
    .values({ id: uuidv7(), userId, name, normalizedName: normalizeName(name) })
    .onConflictDoUpdate({ target: [payees.userId, payees.normalizedName], set: { name } })
    .returning({ id: payees.id });
  return row!.id;
}

async function addTags(tx: Tx, userId: string, transactionId: string, names: string[]) {
  for (const name of new Set(names.map(normalizeName).filter(Boolean))) {
    const [tag] = await tx
      .insert(tags)
      .values({ id: uuidv7(), userId, name })
      .onConflictDoUpdate({ target: [tags.userId, tags.name], set: { name } })
      .returning({ id: tags.id });
    await tx.insert(transactionTags).values({ userId, transactionId, tagId: tag!.id }).onConflictDoNothing();
  }
}

export async function writeTransaction(
  tx: Tx,
  userId: string,
  id: string,
  raw: TransactionInput,
  options: { isNew: boolean; source?: string; tokens?: string[]; importBatchId?: string },
) {
  const input = transactionSchema.parse(raw);

  const accountIds = [input.accountId, input.toAccountId].filter((v): v is string => v !== null);
  const owned = await tx
    .select({ id: accounts.id, currency: accounts.currency })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), inArray(accounts.id, accountIds)));
  const currencyOf = (accountId: string) => {
    const found = owned.find((a) => a.id === accountId);
    if (!found) throw new NotFoundError("Account");
    return found.currency;
  };
  const lines = toLines(input, currencyOf);

  for (const split of lines.splits) {
    if (!split.categoryId) continue;
    const [category] = await tx
      .select({ kind: categories.kind })
      .from(categories)
      .where(and(eq(categories.userId, userId), eq(categories.id, split.categoryId)));
    if (!category) throw new NotFoundError("Category");
    if (category.kind !== input.kind) {
      throw new InvalidTransactionError("splits", `That is not an ${input.kind} category`);
    }
  }

  const header = {
    kind: input.kind,
    date: input.date,
    payeeId: await payeeId(tx, userId, input.payee),
    note: input.note,
    status: input.status,
  };
  if (options.isNew) {
    await tx.insert(transactions).values({ id, userId, source: options.source ?? "manual", importBatchId: options.importBatchId, ...header });
  } else {
    await tx.update(transactions).set(header).where(and(eq(transactions.userId, userId), eq(transactions.id, id)));
    await tx.delete(entries).where(and(eq(entries.userId, userId), eq(entries.transactionId, id)));
    await tx.delete(splits).where(and(eq(splits.userId, userId), eq(splits.transactionId, id)));
    await tx.delete(transactionTags).where(and(eq(transactionTags.userId, userId), eq(transactionTags.transactionId, id)));
  }
  await tx.insert(entries).values(lines.entries.map((e) => ({ id: uuidv7(), userId, transactionId: id, ...e })));
  if (lines.splits.length) {
    await tx.insert(splits).values(lines.splits.map((s) => ({ id: uuidv7(), userId, transactionId: id, ...s })));
  }
  await addTags(tx, userId, id, input.tags);

  const categoryId = lines.splits.length === 1 ? lines.splits[0]!.categoryId : null;
  if (categoryId) {
    for (const token of options.tokens ?? memoryTokens(input.payee, input.note)) {
      await tx
        .insert(categoryMemory)
        .values({ userId, token, categoryId, accountId: input.accountId })
        .onConflictDoUpdate({
          target: [categoryMemory.userId, categoryMemory.token, categoryMemory.categoryId, categoryMemory.accountId],
          set: { count: sql`${categoryMemory.count} + 1`, lastUsed: new Date() },
        });
    }
  }
}

export function transactionsRepo(userId: string) {
  const own = (ids: string[]) => and(eq(transactions.userId, userId), inArray(transactions.id, ids));

  return {
    /** A repeated id is a retry of the same entry, so nothing is added twice. */
    create(input: TransactionInput, options: { id?: string; source?: string; tokens?: string[] } = {}) {
      const id = options.id ?? uuidv7();
      return withUser(userId, async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
        const [existing] = await tx.select({ id: transactions.id }).from(transactions).where(own([id]));
        if (!existing) await writeTransaction(tx, userId, id, input, { ...options, isNew: true });
        return id;
      });
    },

    update(id: string, input: TransactionInput) {
      return withUser(userId, async (tx) => {
        const [current] = await tx.select().from(transactions).where(and(own([id]), isNull(transactions.deletedAt)));
        if (!current) throw new NotFoundError("Transaction");
        if (current.kind === "opening" || current.kind === "adjustment") {
          throw new InvalidTransactionError("kind", "Balance entries cannot be edited. Delete it and reconcile again.");
        }
        await writeTransaction(tx, userId, id, input, { isNew: false });
      });
    },

    list(filters: ListFilters = {}) {
      return withUser(userId, (tx) => readRows(tx, userId, filters));
    },

    async get(id: string) {
      const [row] = await withUser(userId, (tx) => readRows(tx, userId, { ids: [id] }));
      if (!row) throw new NotFoundError("Transaction");
      return row;
    },

    async remove(ids: string[]) {
      if (!ids.length) return 0;
      const rows = await withUser(userId, (tx) =>
        tx.update(transactions).set({ deletedAt: new Date() }).where(and(own(ids), isNull(transactions.deletedAt))).returning({ id: transactions.id }),
      );
      return rows.length;
    },

    async restore(ids: string[]) {
      if (!ids.length) return;
      await withUser(userId, (tx) => tx.update(transactions).set({ deletedAt: null }).where(own(ids)));
    },

    /** Changes many at once. A category only applies to single-category rows of the matching kind. */
    bulkEdit(ids: string[], patch: { categoryId?: string; status?: "pending" | "cleared" | "reconciled"; tag?: string }) {
      return withUser(userId, async (tx) => {
        const mine = await tx
          .select({ id: transactions.id, kind: transactions.kind })
          .from(transactions)
          .where(and(own(ids), isNull(transactions.deletedAt)));
        if (!mine.length) return 0;
        let changed = new Set<string>();
        if (patch.categoryId) {
          const [category] = await tx
            .select()
            .from(categories)
            .where(and(eq(categories.userId, userId), eq(categories.id, patch.categoryId)));
          if (!category) throw new NotFoundError("Category");
          const targets = mine.filter((m) => m.kind === category.kind).map((m) => m.id);
          if (targets.length) {
            const updated = await tx
              .update(splits)
              .set({ categoryId: category.id })
              .where(
                and(
                  eq(splits.userId, userId),
                  inArray(splits.transactionId, targets),
                  sql`(select count(*) from splits s2 where s2.transaction_id = ${splits}.transaction_id) = 1`,
                ),
              )
              .returning({ id: splits.transactionId });
            changed = new Set(updated.map((u) => u.id));
          }
        }
        if (patch.status) {
          await tx.update(transactions).set({ status: patch.status }).where(own(mine.map((m) => m.id)));
          mine.forEach((m) => changed.add(m.id));
        }
        if (patch.tag) {
          for (const m of mine) {
            await addTags(tx, userId, m.id, [patch.tag]);
            changed.add(m.id);
          }
        }
        return changed.size;
      });
    },

    duplicates() {
      return withUser(userId, async (tx) => {
        const rows = (await readRows(tx, userId, { limit: 2000 }))
          .filter((r) => r.kind === "expense" || r.kind === "income")
          .map((r) => ({ ...r, accountId: r.entries[0]!.accountId, amountMinor: r.entries[0]!.amountMinor }));
        const dismissed = await tx.select().from(duplicateDismissals).where(eq(duplicateDismissals.userId, userId));
        const skip = new Set(dismissed.map((d) => `${d.first}:${d.second}`));
        return findDuplicatePairs(rows).filter(([a, b]) => !skip.has([a.id, b.id].sort().join(":")));
      });
    },

    dismissDuplicate(a: string, b: string) {
      const [first, second] = [a, b].sort() as [string, string];
      return withUser(userId, async (tx) => {
        await tx.insert(duplicateDismissals).values({ userId, first, second }).onConflictDoNothing();
      });
    },

    /** Makes the books match the real balance on a date, then marks history as reconciled. */
    reconcile(accountId: string, actualMinor: bigint, date: string) {
      return withUser(userId, async (tx) => {
        const [account] = await tx
          .select()
          .from(accounts)
          .where(and(eq(accounts.userId, userId), eq(accounts.id, accountId)))
          .for("update");
        if (!account) throw new NotFoundError("Account");
        const inScope = and(eq(entries.userId, userId), eq(entries.accountId, accountId), isNull(transactions.deletedAt), sql`${transactions.date} <= ${date}`);
        const rows = await tx
          .select({ id: transactions.id, amountMinor: entries.amountMinor })
          .from(entries)
          .innerJoin(transactions, eq(transactions.id, entries.transactionId))
          .where(inScope);
        const difference = actualMinor - rows.reduce((sum, r) => sum + r.amountMinor, 0n);
        const ids = rows.map((r) => r.id);
        if (difference !== 0n) {
          const id = uuidv7();
          await tx.insert(transactions).values({ id, userId, kind: "adjustment", date, status: "reconciled", note: "Reconciliation" });
          await tx.insert(entries).values({ id: uuidv7(), userId, transactionId: id, accountId, amountMinor: difference, currency: account.currency });
        }
        if (ids.length) await tx.update(transactions).set({ status: "reconciled" }).where(own(ids));
        return difference;
      });
    },

    memory() {
      return withUser(userId, (tx) =>
        tx.select().from(categoryMemory).where(eq(categoryMemory.userId, userId)).orderBy(desc(categoryMemory.lastUsed)).limit(3000),
      );
    },

    /** The account most recently typed into, used when quick add is not told one. */
    async lastAccountId(): Promise<string | null> {
      const [row] = await withUser(userId, (tx) =>
        tx
          .select({ accountId: entries.accountId })
          .from(entries)
          .innerJoin(transactions, eq(transactions.id, entries.transactionId))
          .innerJoin(accounts, eq(accounts.id, entries.accountId))
          .where(and(eq(entries.userId, userId), eq(transactions.kind, "expense"), isNull(accounts.archivedAt)))
          .orderBy(desc(transactions.createdAt))
          .limit(1),
      );
      return row?.accountId ?? null;
    },

    addReceipt(transactionId: string, file: { id: string; mime: string; size: number }) {
      return withUser(userId, async (tx) => {
        const [found] = await tx.select({ id: transactions.id }).from(transactions).where(own([transactionId]));
        if (!found) throw new NotFoundError("Transaction");
        await tx.insert(attachments).values({ ...file, userId, transactionId });
      });
    },

    receipts(transactionId: string) {
      return withUser(userId, (tx) =>
        tx.select().from(attachments).where(and(eq(attachments.userId, userId), eq(attachments.transactionId, transactionId))),
      );
    },

    async receipt(id: string) {
      const [row] = await withUser(userId, (tx) =>
        tx.select().from(attachments).where(and(eq(attachments.userId, userId), eq(attachments.id, id))),
      );
      if (!row) throw new NotFoundError("Receipt");
      return row;
    },

    removeReceipt(id: string) {
      return withUser(userId, async (tx) => {
        const rows = await tx.delete(attachments).where(and(eq(attachments.userId, userId), eq(attachments.id, id))).returning();
        if (!rows.length) throw new NotFoundError("Receipt");
      });
    },
  };
}
