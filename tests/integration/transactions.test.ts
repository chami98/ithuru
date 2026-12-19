import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { NotFoundError } from "@/server/repos/context";
import { accountInput, newUser, TODAY } from "./helpers";

type User = Awaited<ReturnType<typeof newUser>>;
let me: User;
let other: User;
let bank: string;
let cash: string;
let lunch: string;

const expense = (amount: string, extra = {}) => ({
  kind: "expense" as const, date: TODAY, accountId: bank, amount, ...extra,
});
const balance = async (id: string) => (await me.repos.accounts.get(id, TODAY)).balanceMinor;

beforeAll(async () => {
  me = await newUser();
  other = await newUser();
  bank = await me.repos.accounts.create(accountInput("Bank", "1000"), TODAY);
  cash = await me.repos.accounts.create(accountInput("Cash", "0", "cash"), TODAY);
  lunch = (await me.repos.categories.list()).find((c) => c.name === "Lunch")!.id;
});

describe("transactions", () => {
  it("adds once even when the same entry is sent twice", async () => {
    const id = uuidv7();
    const input = expense("100", { payee: "Kottu shop", splits: [{ categoryId: lunch }] });
    await Promise.all([me.repos.transactions.create(input, { id }), me.repos.transactions.create(input, { id })]);
    expect(await balance(bank)).toBe(90000n);
    await me.repos.transactions.remove([id]);
  });

  it("deletes and restores exactly", async () => {
    const id = await me.repos.transactions.create(expense("250"));
    expect(await balance(bank)).toBe(75000n);
    await me.repos.transactions.remove([id]);
    expect(await balance(bank)).toBe(100000n);
    await me.repos.transactions.restore([id]);
    expect(await balance(bank)).toBe(75000n);
    await me.repos.transactions.remove([id]);
  });

  it("edits an expense into a transfer without leaving lines behind", async () => {
    const id = await me.repos.transactions.create(expense("200", { tags: ["Trip"] }));
    await me.repos.transactions.update(id, { kind: "transfer", date: TODAY, accountId: bank, toAccountId: cash, amount: "200" });
    const row = await me.repos.transactions.get(id);
    expect([row.entries.length, row.splits.length, row.tags.length]).toEqual([2, 0, 0]);
    expect([await balance(bank), await balance(cash)]).toEqual([80000n, 20000n]);
    await me.repos.transactions.remove([id]);
  });

  it("requires splits to match the total", async () => {
    const splits = [{ categoryId: lunch, amount: "60" }, { categoryId: null, amount: "30" }];
    await expect(me.repos.transactions.create(expense("100", { splits }))).rejects.toThrow("add up");
  });

  it("filters, searches and bulk edits", async () => {
    const id = await me.repos.transactions.create(expense("10", { payee: "Keells 100%", tags: ["food"] }));
    expect((await me.repos.transactions.list({ q: "100%" })).map((r) => r.id)).toEqual([id]);
    expect(await me.repos.transactions.bulkEdit([id], { categoryId: lunch })).toBe(1);
    expect((await me.repos.transactions.list({ categoryIds: [lunch] })).map((r) => r.id)).toEqual([id]);
    await me.repos.transactions.remove([id]);
  });

  it("reconciles with an adjustment that is not income", async () => {
    expect(await me.repos.transactions.reconcile(bank, 99000n, TODAY)).toBe(-1000n);
    expect(await balance(bank)).toBe(99000n);
    const rows = await me.repos.transactions.list({ accountId: bank });
    expect(rows.find((r) => r.kind === "adjustment")?.splits).toEqual([]);
    expect(rows.every((r) => r.status === "reconciled")).toBe(true);
  });
});

describe("another user", () => {
  it("cannot see, change, delete or attach to anything of mine", async () => {
    const id = await me.repos.transactions.create(expense("5", { payee: "Private", tags: ["secret"], splits: [{ categoryId: lunch }] }));
    const theirs = other.repos.transactions;
    await me.repos.library.saveView("Mine", "q=Private");
    await me.repos.library.saveTemplate("Mine", { amount: "5" });
    await me.repos.transactions.addReceipt(id, { id: uuidv7(), mime: "image/png", size: 1 });
    const [receipt] = await me.repos.transactions.receipts(id);

    expect(await theirs.list({ q: "Private" })).toEqual([]);
    expect(await theirs.list({ ids: [id], accountId: bank })).toEqual([]);
    await expect(theirs.get(id)).rejects.toThrow(NotFoundError);
    await expect(theirs.update(id, expense("1"))).rejects.toThrow(NotFoundError);
    await expect(theirs.create(expense("1"))).rejects.toThrow(NotFoundError);
    await expect(theirs.create(expense("1"), { id })).rejects.toThrow();
    expect(await theirs.remove([id])).toBe(0);
    expect(await theirs.bulkEdit([id], { status: "pending" })).toBe(0);
    await expect(theirs.reconcile(bank, 0n, TODAY)).rejects.toThrow(NotFoundError);
    await expect(theirs.receipt(receipt!.id)).rejects.toThrow(NotFoundError);
    await expect(theirs.addReceipt(id, { id: uuidv7(), mime: "image/png", size: 1 })).rejects.toThrow(NotFoundError);
    await expect(theirs.removeReceipt(receipt!.id)).rejects.toThrow(NotFoundError);
    expect(await theirs.memory()).toEqual([]);
    expect(await other.repos.library.views()).toEqual([]);
    expect(await other.repos.library.templates()).toEqual([]);
    expect(await other.repos.library.tags()).toEqual([]);
    expect(await other.repos.library.payees()).toEqual([]);
    await expect(other.repos.categories.update(lunch, { name: "x" })).rejects.toThrow(NotFoundError);
    const [view] = await me.repos.library.views();
    const [template] = await me.repos.library.templates();
    const tag = (await me.repos.library.tags()).find((t) => t.name === "secret")!;
    await other.repos.library.removeView(view!.id);
    await other.repos.library.removeTemplate(template!.id);
    await other.repos.library.removeTag(tag.id);
    await theirs.restore([id]);
    expect(await me.repos.library.views()).toHaveLength(1);
    expect(await me.repos.library.templates()).toHaveLength(1);
    expect((await me.repos.transactions.get(id)).tags).toEqual(["secret"]);
    expect((await me.repos.transactions.get(id)).payee).toBe("Private");
  });
});
