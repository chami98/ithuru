import "server-only";
import { eq, getTableName } from "drizzle-orm";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { withUser } from "./context";

const TABLES = [
  schema.userSettings, schema.accounts, schema.categories, schema.payees, schema.transactions, schema.entries, schema.splits,
  schema.tags, schema.transactionTags, schema.attachments, schema.templates, schema.savedViews, schema.categoryMemory,
  schema.duplicateDismissals, schema.recurringRules, schema.occurrences, schema.budgets, schema.budgetCategories,
  schema.budgetAlerts, schema.goals, schema.goalContributions, schema.exchangeRates, schema.importBatches,
  schema.importProfiles, schema.rules, schema.dismissedSuggestions, schema.attachmentFiles,
];
export const EXPORTED_TABLES = TABLES.map((t) => getTableName(t));

export function dataRepo(userId: string) {
  return {
    /** Everything stored about this person, including deleted transactions. */
    exportAll() {
      return withUser(userId, async (tx) => {
        const out: Record<string, unknown[]> = {};
        for (const table of TABLES) out[getTableName(table)] = await tx.select().from(table).where(eq(table.userId, userId));
        return out;
      });
    },

    /** Removes the sign-in and, by cascade, every row that belongs to it. */
    async deleteEverything() {
      await db.delete(schema.user).where(eq(schema.user.id, userId));
    },
  };
}
