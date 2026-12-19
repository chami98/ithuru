import { describe, expect, it } from "vitest";
import { parseRate, toBase } from "@/domain/currency";
import { safeToSpend, type ReservedBudget, type SafeInput } from "@/domain/safe-to-spend";

const L = (rupees: number) => BigInt(Math.round(rupees * 100));
const item = (amount: number, label = "x") => ({ label, amountMinor: L(amount), href: "/" });
const budget = (id: string, amount: number, categories: string[], spent = 0, extra: Partial<ReservedBudget> = {}): ReservedBudget => ({
  id, name: id, period: "monthly", amountMinor: L(amount), startDate: "2026-01-01", endDate: null,
  categories: new Set(categories), carriedMinor: 0n, billsMinor: 0n,
  spend: spent ? [{ date: "2026-12-01", amountMinor: L(spent) }] : [],
  ...extra,
});

/** The worked example in PLAN.md. */
const example = (): SafeInput => ({
  today: "2026-12-19",
  windowEnd: "2026-12-24",
  monthStartDay: 25,
  money: [item(142500, "Bank"), item(8300, "Cash")],
  cards: [item(23400)],
  bills: [item(6800, "Electricity"), item(4990, "Internet")],
  goalsDue: [item(15000)],
  setAside: [item(40000)],
  budgets: [budget("Groceries", 30000, ["groceries"], 18000), budget("Transport", 8000, ["transport"], 3500)],
  todayExpenses: [{ amountMinor: L(1200), categoryId: null, fromBill: false }],
});

describe("safe to spend", () => {
  it("matches the worked example", () => {
    const result = safeToSpend(example());
    expect(result).toMatchObject({ freeMinor: L(44110), days: 6, spentTodayMinor: L(1200), todayMinor: L(6351.66) });
  });

  const free = (input: SafeInput) => safeToSpend(input).freeMinor;
  const base = free(example());

  it("does not change when a bill is paid", () => {
    const input = example();
    input.money[0] = item(142500 - 6800);
    input.bills.shift();
    expect(free(input)).toBe(base);
  });
  it("does not change when a card is paid off or a goal is funded", () => {
    const paid = example();
    paid.money[0] = item(142500 - 23400);
    paid.cards = [];
    const saved = example();
    saved.money[0] = item(142500 - 15000);
    saved.goalsDue = [];
    expect([free(paid), free(saved)]).toEqual([base, base]);
  });
  it("does not change when spending inside a reserved budget, by cash or card", () => {
    const cash = example();
    cash.money[0] = item(142500 - 2000);
    cash.budgets[0] = budget("Groceries", 30000, ["groceries"], 20000);
    const card = example();
    card.cards = [item(25400)];
    card.budgets[0] = budget("Groceries", 30000, ["groceries"], 20000);
    expect([free(cash), free(card)]).toEqual([base, base]);
  });
  it("takes overspending of a budget out of free money and counts it as spent today", () => {
    const input = example();
    input.money[0] = item(142500 - 13000);
    input.budgets[0] = budget("Groceries", 30000, ["groceries"], 0, { spend: [{ date: "2026-12-01", amountMinor: L(18000) }, { date: "2026-12-19", amountMinor: L(13000) }] });
    input.todayExpenses.push({ amountMinor: L(13000), categoryId: "groceries", fromBill: false });
    const result = safeToSpend(input);
    expect(result.freeMinor).toBe(base - L(1000));
    expect(result.spentTodayMinor).toBe(L(2200));
  });
  it("counts a bill inside a reserved budget once", () => {
    const input = example();
    input.budgets.push(budget("Utilities", 10000, ["power"], 0, { billsMinor: L(6800) }));
    expect(free(input)).toBe(base - L(3200));
  });
  it("reserves the larger of a parent and its children, not both", () => {
    const input = example();
    input.budgets = [budget("Food", 20000, ["food", "lunch"]), budget("Lunch", 5000, ["lunch"])];
    expect(safeToSpend(input).totals.reserved).toBe(L(20000));
    input.budgets[1] = budget("Lunch", 25000, ["lunch"]);
    expect(safeToSpend(input).totals.reserved).toBe(L(25000));
  });
  it("adds only the share of later weeks and of a yearly budget", () => {
    const input = example();
    // Week of 14–20 Dec (full remainder) plus 21–24 Dec (4 of 7 days).
    input.budgets = [budget("Weekly", 700, ["a"], 0, { period: "weekly" })];
    expect(safeToSpend(input).totals.reserved).toBe(L(1100));
    input.budgets = [budget("Yearly", 36500, ["a"], 30000, { period: "yearly" })];
    expect(safeToSpend(input).totals.reserved).toBe(L(5800));
  });
  it("says how short you are instead of going negative", () => {
    const input = example();
    input.money = [item(1000)];
    const result = safeToSpend(input);
    expect(result.todayMinor).toBe(0n);
    expect(result.shortfallMinor).toBe(-result.freeMinor);
  });
});

describe("currency conversion", () => {
  const rates = { USD: parseRate("300.5")!, JPY: parseRate("2.05")! };
  it("converts exactly and respects decimal places", () => {
    expect(toBase(1000n, "USD", "LKR", rates)).toBe(300500n);
    expect(toBase(1000n, "JPY", "LKR", rates)).toBe(205000n);
    expect(toBase(-333n, "USD", "LKR", rates)).toBe(-100067n);
  });
  it("never treats a missing rate as zero", () => expect(toBase(1n, "EUR", "LKR", rates)).toBeNull());
});
