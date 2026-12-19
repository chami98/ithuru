import "server-only";
import { eq } from "drizzle-orm";
import { userSettings } from "@/db/schema";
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
    finishOnboarding() {
      return withUser(userId, async (tx) => {
        await tx.update(userSettings).set({ onboardedAt: new Date() }).where(eq(userSettings.userId, userId));
      });
    },
  };
}
