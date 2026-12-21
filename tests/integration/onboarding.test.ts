import { describe, expect, it } from "vitest";
import { parseStartingAccounts } from "@/domain/onboarding";
import { newUser, TODAY } from "./helpers";

const starting = (values: Record<string, string>) => parseStartingAccounts(values, "LKR").accounts;

describe("first-time setup", () => {
  it("starts at the beginning, unfinished, with no tour waiting", async () => {
    const { repos } = await newUser();
    expect(await repos.settings.get()).toMatchObject({ onboardingStep: "welcome", onboardedAt: null, tourPending: false });
  });

  it("adds each starting account once, however often the step is sent", async () => {
    const { repos } = await newUser();
    await repos.settings.get();
    const inputs = starting({ cash: "500", bank: "25,000", bankName: "Everyday", savings: "" });
    await Promise.all([repos.settings.addStartingAccounts(inputs, TODAY), repos.settings.addStartingAccounts(inputs, TODAY)]);
    const accounts = await repos.accounts.list(TODAY);
    expect(accounts.map((a) => [a.name, a.balanceMinor])).toEqual([["Cash in hand", 50_000n], ["Everyday", 2_500_000n]]);
  });

  it("rejects text that is not an amount and accepts a blank form", () => {
    expect(parseStartingAccounts({ cash: "lots" }, "LKR").errors.cash).toBeTruthy();
    expect(parseStartingAccounts({}, "LKR")).toEqual({ accounts: [], errors: {} });
  });

  it("keeps the first completion date and does not bring a dismissed tour back", async () => {
    const { repos } = await newUser();
    await repos.settings.get();
    await repos.settings.finishOnboarding();
    const first = await repos.settings.get();
    expect(first.tourPending).toBe(true);
    await repos.settings.setTourPending(false);
    await repos.settings.finishOnboarding();
    expect(await repos.settings.get()).toMatchObject({ onboardedAt: first.onboardedAt, tourPending: false });
  });

  it("changes only the person's own progress and name", async () => {
    const [alice, bob] = [await newUser(), await newUser()];
    await alice.repos.settings.get();
    await bob.repos.settings.get();
    await alice.repos.settings.saveStep("accounts");
    await alice.repos.settings.saveName("Alice");
    expect((await bob.repos.settings.get()).onboardingStep).toBe("welcome");
    const { db } = await import("@/db/client");
    const { user } = await import("@/db/schema");
    const names = Object.fromEntries((await db.select().from(user)).map((u) => [u.id, u.name]));
    expect([names[alice.id], names[bob.id]]).toEqual(["Alice", "Test"]);
  });
});
