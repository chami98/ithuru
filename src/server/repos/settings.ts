import "server-only";
import { and, eq } from "drizzle-orm";
import { exchangeRates, userSettings } from "@/db/schema";
import type { Settings } from "@/domain/settings";
import { withUser } from "./context";

export function settingsRepo(userId: string) {
  return {
    get() {
      return withUser(userId, async (tx) => {
        await tx.insert(userSettings).values({ userId }).onConflictDoNothing();
        const [row] = await tx.select().from(userSettings).where(eq(userSettings.userId, userId));
        return row!;
      });
    },
    save(input: Settings) {
      return withUser(userId, async (tx) => {
        await tx
          .insert(userSettings)
          .values({ userId, ...input })
          .onConflictDoUpdate({ target: userSettings.userId, set: input });
      });
    },
    rates() {
      return withUser(userId, async (tx) => {
        const rows = await tx.select().from(exchangeRates).where(eq(exchangeRates.userId, userId));
        return Object.fromEntries(rows.map((r) => [r.currency, r.rateE8])) as Record<string, bigint>;
      });
    },
    saveRate(currency: string, rateE8: bigint | null) {
      return withUser(userId, async (tx) => {
        if (rateE8 === null) {
          await tx.delete(exchangeRates).where(and(eq(exchangeRates.userId, userId), eq(exchangeRates.currency, currency)));
          return;
        }
        await tx
          .insert(exchangeRates)
          .values({ userId, currency, rateE8 })
          .onConflictDoUpdate({ target: [exchangeRates.userId, exchangeRates.currency], set: { rateE8 } });
      });
    },
    finishOnboarding() {
      return withUser(userId, async (tx) => {
        await tx.update(userSettings).set({ onboardedAt: new Date() }).where(eq(userSettings.userId, userId));
      });
    },
  };
}
