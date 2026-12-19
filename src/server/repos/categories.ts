import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import type { Tx } from "@/db/client";
import { categories } from "@/db/schema";
import { DEFAULT_CATEGORIES, type CategoryKind } from "@/domain/categories";
import { NotFoundError, withUser } from "./context";

async function addDefaults(tx: Tx, userId: string) {
  // Stops two first requests from both inserting the starter list.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
  const existing = await tx.select({ id: categories.id }).from(categories).where(eq(categories.userId, userId)).limit(1);
  if (existing.length > 0) return;
  for (const kind of ["expense", "income"] as const) {
    for (const [name, children] of DEFAULT_CATEGORIES[kind]) {
      const id = uuidv7();
      await tx.insert(categories).values({ id, userId, name, kind });
      for (const child of children) await tx.insert(categories).values({ id: uuidv7(), userId, name: child, kind, parentId: id });
    }
  }
}

export function categoriesRepo(userId: string) {
  const own = (id: string) => and(eq(categories.userId, userId), eq(categories.id, id));
  return {
    list({ includeArchived = false } = {}) {
      return withUser(userId, async (tx) => {
        await addDefaults(tx, userId);
        return tx
          .select()
          .from(categories)
          .where(and(eq(categories.userId, userId), includeArchived ? undefined : isNull(categories.archivedAt)))
          .orderBy(asc(categories.name));
      });
    },

    create(input: { name: string; kind: CategoryKind; parentId: string | null }) {
      return withUser(userId, async (tx) => {
        let kind = input.kind;
        if (input.parentId) {
          const [parent] = await tx.select().from(categories).where(own(input.parentId));
          if (!parent) throw new NotFoundError("Category");
          kind = parent.kind;
        }
        const id = uuidv7();
        await tx.insert(categories).values({ id, userId, name: input.name, kind, parentId: input.parentId });
        return id;
      });
    },

    async update(id: string, patch: { name?: string; archived?: boolean }) {
      const rows = await withUser(userId, (tx) =>
        tx
          .update(categories)
          .set({
            name: patch.name,
            archivedAt: patch.archived === undefined ? undefined : patch.archived ? new Date() : null,
          })
          .where(own(id))
          .returning({ id: categories.id }),
      );
      if (rows.length === 0) throw new NotFoundError("Category");
    },
  };
}
