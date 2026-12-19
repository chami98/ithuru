import { describe, expect, it } from "vitest";
import { findDuplicatePairs } from "@/domain/duplicates";
import { parseQuickAdd, type QuickContext } from "@/domain/quick-add";
import { textCell } from "@/domain/csv";

const ctx: QuickContext = {
  accounts: [
    { id: "cash", name: "Cash wallet", aliases: ["cash"], currency: "LKR", type: "cash" },
    { id: "bank", name: "Everyday bank", aliases: ["bank"], currency: "LKR", type: "bank" },
  ],
  categories: [
    { id: "food", parentId: null, name: "Food", kind: "expense" },
    { id: "lunch", parentId: "food", name: "Lunch", kind: "expense" },
    { id: "dining", parentId: "food", name: "Dining out", kind: "expense" },
    { id: "salary", parentId: null, name: "Salary", kind: "income" },
  ],
  memory: [],
  today: "2026-12-19",
  defaultAccountId: "bank",
};
const parse = (text: string, extra: Partial<QuickContext> = {}) => parseQuickAdd(text, { ...ctx, ...extra });

describe("quick add", () => {
  it("reads amount, category and account", () => {
    expect(parse("450 lunch cash")).toMatchObject({
      kind: "expense", amountMinor: 45000n, categoryId: "lunch", accountId: "cash",
      payee: "", date: "2026-12-19", assumed: [], problems: [],
    });
  });
  it("reads income, multi-word names, dates and tags", () => {
    expect(parse("salary +85,000 everyday bank")).toMatchObject({ kind: "income", amountMinor: 8500000n, categoryId: "salary", accountId: "bank" });
    expect(parse("1.5k dining out yesterday #trip")).toMatchObject({ amountMinor: 150000n, categoryId: "dining", date: "2026-12-18", tags: ["trip"] });
    expect(parse("200 monday").date).toBe("2026-12-14");
  });
  it("reads a transfer and its direction", () => {
    expect(parse("5000 bank to cash")).toMatchObject({ kind: "transfer", accountId: "bank", toAccountId: "cash", categoryId: null, problems: [] });
  });
  it("says what it guessed", () => {
    expect(parse("300 kottu")).toMatchObject({ accountId: "bank", payee: "kottu", categoryId: null, assumed: ["account"] });
  });
  it("prefers what was chosen before", () => {
    const memory = [{ token: "kottu", categoryId: "dining", accountId: "cash", count: 3 }];
    expect(parse("300 kottu", { memory })).toMatchObject({ categoryId: "dining", accountId: "cash" });
  });
  it("asks for an amount", () => {
    expect(parse("lunch cash")).toMatchObject({ amountMinor: null, problems: ["Type an amount, for example 450"] });
  });
});

it("flags likely duplicates only", () => {
  const row = (id: string, date: string, payee: string) => ({ id, date, payee, accountId: "a", amountMinor: -100n });
  const pairs = findDuplicatePairs([row("1", "2026-12-01", "Keells"), row("2", "2026-12-02", "keells super"), row("3", "2026-12-10", "Keells")]);
  expect(pairs.map(([a, b]) => [a.id, b.id])).toEqual([["1", "2"]]);
});

it("defuses spreadsheet formulas in exports", () => {
  expect(textCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
});
