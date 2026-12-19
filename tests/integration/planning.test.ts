import { beforeAll, describe, expect, it } from "vitest";
import { budgetProgress } from "@/domain/budgets";
import { NotFoundError } from "@/server/repos/context";
import { accountInput, newUser, TODAY } from "./helpers";

type User = Awaited<ReturnType<typeof newUser>>;
let me: User;
let other: User;
let bank: string;
let savings: string;
let food: string;
let lunch: string;

beforeAll(async () => {
  me = await newUser();
  other = await newUser();
  bank = await me.repos.accounts.create(accountInput("Bank", "100000"), TODAY);
  savings = await me.repos.accounts.create(accountInput("Savings", "0", "savings"), TODAY);
  const all = await me.repos.categories.list();
  food = all.find((c) => c.name === "Food")!.id;
  lunch = all.find((c) => c.name === "Lunch")!.id;
});

const rule = () => ({
  name: "Internet", kind: "expense" as const, accountId: bank, toAccountId: null, amountMinor: 499000n,
  categoryId: null, frequency: "monthly" as const, interval: 1, anchorDate: "2026-12-10", endDate: null, autoPost: false,
});
const budget = (name: string, categoryIds: string[]) => ({
  name, categoryIds, period: "monthly" as const, amountMinor: 100000n, currency: "LKR",
  startDate: "2026-12-01", endDate: null, rollover: false, reservesMoney: true,
});
const balance = async (id: string) => (await me.repos.accounts.get(id, TODAY)).balanceMinor;
const december = () => me.repos.recurring.occurrences("2026-12-01", "2026-12-31");

describe("bills", () => {
  it("generates once, pays once, and becomes due again if the payment is deleted", async () => {
    await me.repos.recurring.save(null, rule(), TODAY);
    await Promise.all([me.repos.recurring.refresh(TODAY), me.repos.recurring.refresh(TODAY)]);
    const [bill, extra] = await december();
    expect([bill!.state, extra]).toEqual(["due", undefined]);
    const before = await balance(bank);
    await me.repos.recurring.pay(bill!.id, TODAY);
    await me.repos.recurring.pay(bill!.id, TODAY);
    expect(await balance(bank)).toBe(before - 499000n);
    const [payment] = await me.repos.transactions.list({ q: "Internet" });
    await me.repos.transactions.remove([payment!.id]);
    expect((await december())[0]!.state).toBe("due");
    await me.repos.recurring.setSkipped(bill!.id, true);
    expect((await december())[0]!.state).toBe("skipped");
    await me.repos.recurring.setSkipped(bill!.id, false);

    await expect(other.repos.recurring.pay(bill!.id, TODAY)).rejects.toThrow(NotFoundError);
    await expect(other.repos.recurring.setSkipped(bill!.id, true)).rejects.toThrow(NotFoundError);
    await expect(other.repos.recurring.save(null, rule(), TODAY)).rejects.toThrow(NotFoundError);
    await expect(other.repos.recurring.save(bill!.ruleId, rule(), TODAY)).rejects.toThrow(NotFoundError);
    await expect(other.repos.recurring.remove(bill!.ruleId)).rejects.toThrow(NotFoundError);
    expect(await other.repos.recurring.occurrences("2026-01-01", "2027-12-31")).toEqual([]);
  });
});

describe("budgets", () => {
  it("counts subcategories and alerts once per threshold", async () => {
    const id = await me.repos.budgets.save(null, budget("Food", [food]));
    await me.repos.transactions.create({ kind: "expense", date: TODAY, accountId: bank, amount: "850", splits: [{ categoryId: lunch }] });
    const { spend, budget: saved } = await me.repos.budgets.get(id);
    expect(budgetProgress(saved, spend, TODAY, 1)).toMatchObject({ spentMinor: 85000n, percent: 85, state: "near" });
    expect(await me.repos.budgets.newAlerts(TODAY, 1)).toEqual([{ name: "Food", threshold: 80 }]);
    expect(await me.repos.budgets.newAlerts(TODAY, 1)).toEqual([]);

    // Parent and child may both reserve; two budgets for the same category may not.
    await me.repos.budgets.save(null, budget("Lunch", [lunch]));
    await expect(me.repos.budgets.save(null, budget("Food again", [food]))).rejects.toThrow("already reserves");

    await expect(other.repos.budgets.get(id)).rejects.toThrow(NotFoundError);
    await expect(other.repos.budgets.save(id, budget("x", []))).rejects.toThrow(NotFoundError);
    await expect(other.repos.budgets.save(null, budget("x", [food]))).rejects.toThrow(NotFoundError);
    await expect(other.repos.budgets.remove(id)).rejects.toThrow(NotFoundError);
    expect(await other.repos.budgets.withSpend()).toEqual([]);
  });
});

describe("goals", () => {
  it("moves money with a contribution and takes it back when removed", async () => {
    const input = { name: "Trip", targetMinor: 1_000_000n, currency: "LKR", targetDate: null, linkedAccountId: savings };
    const id = await me.repos.goals.save(null, input);
    const before = await balance(bank);
    await me.repos.goals.contribute(id, { amountMinor: 200000n, date: TODAY, fromAccountId: bank });
    expect([await balance(bank), await balance(savings)]).toEqual([before - 200000n, 200000n]);
    const [contribution] = (await me.repos.goals.get(id)).contributions;

    await expect(other.repos.goals.get(id)).rejects.toThrow(NotFoundError);
    await expect(other.repos.goals.save(id, { ...input, linkedAccountId: null })).rejects.toThrow(NotFoundError);
    await expect(other.repos.goals.save(null, input)).rejects.toThrow(NotFoundError);
    await expect(other.repos.goals.contribute(id, { amountMinor: 1n, date: TODAY, fromAccountId: null })).rejects.toThrow(NotFoundError);
    await expect(other.repos.goals.removeContribution(contribution!.id)).rejects.toThrow(NotFoundError);
    await expect(other.repos.goals.remove(id)).rejects.toThrow(NotFoundError);

    await me.repos.transactions.update(contribution!.transactionId!, {
      kind: "transfer", date: TODAY, accountId: bank, toAccountId: savings, amount: "1500",
    });
    expect((await me.repos.goals.get(id)).contributions[0]!.amountMinor).toBe(150000n);

    await me.repos.goals.removeContribution(contribution!.id);
    expect(await balance(savings)).toBe(0n);
    expect((await me.repos.goals.get(id)).contributions).toEqual([]);
  });
});

describe("reports and rates", () => {
  it("never include transfers and are private", async () => {
    await me.repos.transactions.create({ kind: "transfer", date: TODAY, accountId: bank, toAccountId: savings, amount: "77" });
    const lines = await me.repos.reports.lines("2026-01-01", "2026-12-31");
    expect(lines.every((l) => l.kind === "expense" || l.kind === "income")).toBe(true);
    expect(lines.some((l) => l.amountMinor === 7700n)).toBe(false);
    await me.repos.settings.saveRate("USD", 30_000_000_000n);
    expect(await other.repos.reports.lines("2026-01-01", "2026-12-31")).toEqual([]);
    expect(await other.repos.reports.movements("2027-12-31")).toEqual([]);
    expect(await other.repos.settings.rates()).toEqual({});
    expect(await other.repos.recurring.billTransactionIds(lines.map((l) => l.transactionId))).toEqual([]);
  });
});
