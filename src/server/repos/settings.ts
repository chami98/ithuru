import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { accounts, exchangeRates, user, userSettings } from "@/db/schema";
import type { NewAccount } from "@/domain/accounts";
import type { OnboardingStep } from "@/domain/onboarding";
import type { Settings } from "@/domain/settings";
import { insertAccount } from "./accounts";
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
    saveName(name: string) {
      // The identity table has no row-level security, so the id here is the only guard.
      return withUser(userId, async (tx) => {
        await tx.update(user).set({ name }).where(eq(user.id, userId));
      });
    },
    saveStep(step: OnboardingStep) {
      return withUser(userId, async (tx) => {
        await tx.update(userSettings).set({ onboardingStep: step }).where(eq(userSettings.userId, userId));
      });
    },
    /** Adds only the types the person does not have yet, so sending the step twice adds nothing. */
    addStartingAccounts(inputs: NewAccount[], today: string) {
      return withUser(userId, async (tx) => {
        // Two sends at once wait for each other here.
        await tx.select().from(userSettings).where(eq(userSettings.userId, userId)).for("update");
        const have = new Set((await tx.select({ type: accounts.type }).from(accounts).where(eq(accounts.userId, userId))).map((a) => a.type));
        for (const input of inputs) if (!have.has(input.type)) await insertAccount(tx, userId, input, today);
      });
    },
    /** Only the first call counts: a repeat keeps the date and does not bring the tour back. */
    finishOnboarding() {
      return withUser(userId, async (tx) => {
        await tx
          .update(userSettings)
          .set({ onboardedAt: new Date(), tourPending: true })
          .where(and(eq(userSettings.userId, userId), isNull(userSettings.onboardedAt)));
      });
    },
    setTourPending(tourPending: boolean) {
      return withUser(userId, async (tx) => {
        await tx.update(userSettings).set({ tourPending }).where(eq(userSettings.userId, userId));
      });
    },
  };
}
