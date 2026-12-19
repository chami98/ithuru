import { eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db/client";
import { accounts, entries, transactions } from "@/db/schema";
import { NotFoundError, withUser } from "@/server/repos/context";
import { accountInput, newUser, TODAY } from "./helpers";

type User = Awaited<ReturnType<typeof newUser>>;
let alice: User;
let bob: User;
let aliceAccount: string;

beforeAll(async () => {
  alice = await newUser();
  bob = await newUser();
  aliceAccount = await alice.repos.accounts.create(accountInput("Alice bank", "5000"), TODAY);
  await alice.repos.settings.get();
});

describe("repositories", () => {
  it("shows a user only their own accounts", async () => {
    expect(await bob.repos.accounts.list(TODAY)).toEqual([]);
    expect(await alice.repos.accounts.list(TODAY)).toHaveLength(1);
  });

  it("refuses to read, change or archive another user's account", async () => {
    await expect(bob.repos.accounts.get(aliceAccount, TODAY)).rejects.toThrow(NotFoundError);
    await expect(bob.repos.accounts.update(aliceAccount, accountInput("Mine now"))).rejects.toThrow(NotFoundError);
    await expect(bob.repos.accounts.setArchived(aliceAccount, true)).rejects.toThrow(NotFoundError);
    expect(await bob.repos.transactions.list({ accountId: aliceAccount })).toEqual([]);
    expect((await alice.repos.accounts.get(aliceAccount, TODAY)).name).toBe("Alice bank");
  });

  it("keeps settings separate", async () => {
    await bob.repos.settings.save({ baseCurrency: "USD", timezone: "UTC", monthStartDay: 5 });
    expect((await alice.repos.settings.get()).baseCurrency).toBe("LKR");
  });
});

describe("database rules, with no application filtering", () => {
  it("row-level security hides other users' rows", async () => {
    expect(await withUser(bob.id, (tx) => tx.select().from(accounts))).toEqual([]);
    expect(await withUser(bob.id, (tx) => tx.select().from(entries))).toEqual([]);
    expect(await withUser(bob.id, (tx) => tx.select().from(transactions))).toEqual([]);
  });

  it("returns nothing when no user is set", async () => {
    expect(await db.select().from(accounts)).toEqual([]);
  });

  it("blocks writing rows owned by someone else", async () => {
    await expect(
      withUser(bob.id, (tx) =>
        tx.insert(accounts).values({ id: uuidv7(), userId: alice.id, name: "x", type: "cash", currency: "LKR", includeInSafe: true }),
      ),
    ).rejects.toMatchObject({ cause: { message: expect.stringContaining("row-level security") } });
    const changed = await withUser(bob.id, (tx) =>
      tx.update(accounts).set({ name: "hacked" }).where(eq(accounts.id, aliceAccount)).returning(),
    );
    expect(changed).toEqual([]);
  });

  it("blocks attaching an entry to another user's account", async () => {
    await expect(
      withUser(bob.id, async (tx) => {
        const id = uuidv7();
        await tx.insert(transactions).values({ id, userId: bob.id, kind: "opening", date: TODAY });
        await tx.insert(entries).values({ id: uuidv7(), userId: bob.id, transactionId: id, accountId: aliceAccount, amountMinor: 1n, currency: "LKR" });
      }),
    ).rejects.toMatchObject({ cause: { code: "23503" } });
  });

  it("protects every table that has a user_id", async () => {
    const { rows } = await pool.query(`
      select c.relname as name, c.relrowsecurity and c.relforcerowsecurity as forced,
             exists (select 1 from pg_policy p where p.polrelid = c.oid) as policy
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname not like 'auth\\_%'
        and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'user_id')`);
    expect(rows.length).toBeGreaterThanOrEqual(7);
    expect(rows.filter((r) => !r.forced || !r.policy)).toEqual([]);
  });

  it("runs the app as a role that cannot bypass the rules", async () => {
    const result = await db.execute(sql`select rolsuper, rolbypassrls from pg_roles where rolname = current_user`);
    expect(result.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
  });
});
