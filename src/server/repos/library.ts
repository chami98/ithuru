import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { payees, savedViews, tags, templates } from "@/db/schema";
import { withUser } from "./context";

/** Small named things: templates, saved views, tags and payees. */
export function libraryRepo(userId: string) {
  return {
    tags: () => withUser(userId, (tx) => tx.select().from(tags).where(eq(tags.userId, userId)).orderBy(asc(tags.name))),
    removeTag: (id: string) =>
      withUser(userId, async (tx) => {
        await tx.delete(tags).where(and(eq(tags.userId, userId), eq(tags.id, id)));
      }),
    payees: () =>
      withUser(userId, (tx) => tx.select().from(payees).where(eq(payees.userId, userId)).orderBy(asc(payees.name)).limit(500)),

    templates: () => withUser(userId, (tx) => tx.select().from(templates).where(eq(templates.userId, userId)).orderBy(asc(templates.name))),
    saveTemplate: (name: string, payload: Record<string, unknown>) =>
      withUser(userId, async (tx) => {
        await tx.insert(templates).values({ id: uuidv7(), userId, name, payload });
      }),
    removeTemplate: (id: string) =>
      withUser(userId, async (tx) => {
        await tx.delete(templates).where(and(eq(templates.userId, userId), eq(templates.id, id)));
      }),

    views: () => withUser(userId, (tx) => tx.select().from(savedViews).where(eq(savedViews.userId, userId)).orderBy(asc(savedViews.name))),
    saveView: (name: string, query: string) =>
      withUser(userId, async (tx) => {
        await tx.insert(savedViews).values({ id: uuidv7(), userId, name, query });
      }),
    removeView: (id: string) =>
      withUser(userId, async (tx) => {
        await tx.delete(savedViews).where(and(eq(savedViews.userId, userId), eq(savedViews.id, id)));
      }),
  };
}
