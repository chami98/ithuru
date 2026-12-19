import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { db, pool } from "@/db/client";
import { withUser } from "@/server/repos/context";
import { EXPORTED_TABLES } from "@/server/repos/data";
import { accountInput, newUser, TODAY } from "./helpers";

async function populated(label: string) {
  const u = await newUser();
  const bank = await u.repos.accounts.create(accountInput(`${label} bank`, "500"), TODAY);
  const food = (await u.repos.categories.list()).find((c) => c.name === "Food")!.id;
  await u.repos.transactions.create({ kind: "expense", date: TODAY, accountId: bank, amount: "5", payee: label, tags: ["t"], splits: [{ categoryId: food }] });
  await u.repos.budgets.save(null, { name: "F", period: "monthly", amountMinor: 1n, currency: "LKR", startDate: TODAY, endDate: null, rollover: false, reservesMoney: true, categoryIds: [food] });
  await u.repos.recurring.save(null, { name: "R", kind: "expense", accountId: bank, toAccountId: null, amountMinor: 1n, categoryId: food, frequency: "monthly", interval: 1, anchorDate: TODAY, endDate: null, autoPost: false }, TODAY);
  return u;
}

it("exports every user-owned table and nobody else's rows", async () => {
  const { rows } = await pool.query(`
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'user_id' and table_name not like 'auth\\_%'`);
  expect([...EXPORTED_TABLES].sort()).toEqual(rows.map((r) => r.table_name).sort());

  const mine = await populated("Mine");
  await populated("Theirs");
  const data = await mine.repos.data.exportAll();
  expect(data.transactions!.length).toBeGreaterThan(0);
  const owners = Object.values(data).flat().map((row) => (row as { userId: string }).userId);
  expect(new Set(owners)).toEqual(new Set([mine.id]));
});

it("deletes all of one person's data and leaves others alone", async () => {
  const gone = await populated("Gone");
  const kept = await populated("Kept");
  await gone.repos.data.deleteEverything();
  for (const table of EXPORTED_TABLES) {
    const result = await withUser(gone.id, (tx) => tx.execute(sql.raw(`select count(*)::int as n from ${table}`)));
    expect([table, result.rows[0]!.n]).toEqual([table, 0]);
  }
  expect((await db.execute(sql`select 1 from auth_user where id = ${gone.id}`)).rows).toEqual([]);
  expect(await kept.repos.accounts.list(TODAY)).toHaveLength(1);
});
