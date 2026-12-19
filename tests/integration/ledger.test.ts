import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { entries, splits, transactions } from "@/db/schema";
import { withUser } from "@/server/repos/context";
import { accountInput, newUser, TODAY } from "./helpers";

type User = Awaited<ReturnType<typeof newUser>>;
let me: User;
let a: string;
let b: string;

beforeAll(async () => {
  me = await newUser();
  a = await me.repos.accounts.create(accountInput("A", "1000"), TODAY);
  b = await me.repos.accounts.create(accountInput("B", "0"), TODAY);
});

type Line = [account: string, amount: bigint];
function post(kind: "transfer" | "expense", lines: Line[], splitAmounts: bigint[] = [], date = TODAY) {
  return withUser(me.id, async (tx) => {
    const id = uuidv7();
    await tx.insert(transactions).values({ id, userId: me.id, kind, date });
    for (const [accountId, amountMinor] of lines) {
      await tx.insert(entries).values({ id: uuidv7(), userId: me.id, transactionId: id, accountId, amountMinor, currency: "LKR" });
    }
    for (const amountMinor of splitAmounts) {
      await tx.insert(splits).values({ id: uuidv7(), userId: me.id, transactionId: id, amountMinor });
    }
  });
}
const balance = async (id: string) => (await me.repos.accounts.get(id, TODAY)).balanceMinor;
const rejected = { cause: { message: expect.stringContaining("invalid") } };

describe("ledger", () => {
  it("derives balances from transactions", async () => {
    expect(await balance(a)).toBe(100000n);
    await post("expense", [[a, -45000n]], [-45000n]);
    expect(await balance(a)).toBe(55000n);
  });

  it("moves money in one transfer", async () => {
    await post("transfer", [[a, -5000n], [b, 5000n]]);
    expect([await balance(a), await balance(b)]).toEqual([50000n, 5000n]);
  });

  it("leaves future-dated entries out of today's balance", async () => {
    await post("expense", [[a, -100n]], [-100n], "2027-01-01");
    expect(await balance(a)).toBe(50000n);
  });

  it("rejects half a transfer and keeps nothing", async () => {
    await expect(post("transfer", [[a, -5000n]])).rejects.toMatchObject(rejected);
    expect(await balance(a)).toBe(50000n);
  });

  it("rejects transfers that do not balance or carry categories", async () => {
    await expect(post("transfer", [[a, -5000n], [b, 4000n]])).rejects.toMatchObject(rejected);
    await expect(post("transfer", [[a, -5000n], [b, 5000n]], [-5000n])).rejects.toMatchObject(rejected);
  });

  it("rejects splits that do not add up", async () => {
    await expect(post("expense", [[a, -1000n]], [-600n, -300n])).rejects.toMatchObject(rejected);
    await expect(post("expense", [[a, -1000n]])).rejects.toMatchObject(rejected);
  });
});
