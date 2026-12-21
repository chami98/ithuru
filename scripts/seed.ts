/** Fake demo data for a person who has signed up but added no accounts yet. */
import "dotenv/config";

const { eq } = await import("drizzle-orm");
const { db, pool } = await import("../src/db/client");
const { user } = await import("../src/db/schema");
const { reposFor } = await import("../src/server/repos");
const { newAccountSchema } = await import("../src/domain/accounts");
const { todayIn } = await import("../src/domain/dates");

const email = process.argv[2];
if (!email) throw new Error("Sign up in the app first, then run: pnpm db:seed you@example.com");
const [demo] = await db.select().from(user).where(eq(user.email, email));
if (!demo) throw new Error("No one has signed up with that email on this database");
const repos = reposFor(demo.id);
const settings = await repos.settings.get();
await repos.settings.save({ baseCurrency: "LKR", timezone: "Asia/Colombo", monthStartDay: 25 });
await repos.settings.finishOnboarding();
await repos.settings.setTourPending(false);

const today = todayIn(settings.timezone);
if ((await repos.accounts.list(today)).length) throw new Error("That person already has accounts; seed an empty one");
const { addDays } = await import("../src/domain/text");
const { addMonths } = await import("../src/domain/recurrence");

// Three months of made-up history: [date, account, amount in rupees, payee, category].
const history: [string, string, number, string, string][] = [];
for (let back = 75; back >= 0; back -= 3) {
  const date = addDays(today, -back);
  history.push([date, "Cash wallet", 350 + (back % 5) * 40, "Office canteen", "Lunch"]);
  if (back % 9 === 0) history.push([date, "Everyday bank", 3200 + (back % 4) * 450, "Corner Supermarket", "Groceries"]);
  if (back % 12 === 0) history.push([date, "Blue card", 4500, "City Fuel", "Fuel"]);
}
for (const months of [-3, -2, -1]) {
  const date = addMonths(today, months);
  history.push([date, "Blue card", 1590, "StreamBox", "Subscriptions"]);
  history.push([date, "Everyday bank", 185000, "Example Company", "Salary"]);
}
const isIncome = (category: string) => category === "Salary";
const net = (account: string) =>
  history.filter((h) => h[1] === account).reduce((sum, h) => sum + (isIncome(h[4]) ? h[2] : -h[2]), 0);

/** Monthly savings and card payments, so the balances stay believable. */
const moves: [string, string, string, number][] = [-3, -2, -1].flatMap((months) => {
  const date = addDays(addMonths(today, months), 1);
  return [
    [date, "Everyday bank", "Rainy day", 120000],
    [date, "Everyday bank", "Blue card", 9000],
  ] as [string, string, string, number][];
});
const moved = (account: string) =>
  moves.reduce((sum, m) => sum + (m[2] === account ? m[3] : 0) - (m[1] === account ? m[3] : 0), 0);

// [name, type, balance wanted today (negative is owed), short names, spendable].
const seedAccounts = [
  ["Cash wallet", "cash", 18300, "cash,wallet", true],
  ["Everyday bank", "bank", 142500, "bank", true],
  ["Rainy day", "savings", 395000, "savings", false],
  ["Blue card", "credit_card", -23400, "card", false],
] as const;
const openingDate = addDays(today, -95);
for (const [name, type, wanted, aliases, includeInSafe] of seedAccounts) {
  // The goal contribution below moves 15,000 from the bank into savings.
  const goalMove = name === "Everyday bank" ? -15000 : name === "Rainy day" ? 15000 : 0;
  const opening = wanted - net(name) - moved(name) - goalMove;
  await repos.accounts.create(
    newAccountSchema.parse({
      name, type, aliases, includeInSafe,
      openingBalance: String(type === "credit_card" ? -opening : opening),
      currency: "LKR", creditLimit: "", statementDay: "", dueDay: "",
    }),
    openingDate,
  );
}

const accounts = await repos.accounts.list(today);
const id = (name: string) => accounts.find((a) => a.name === name)!.id;
const categories = await repos.categories.list();
const category = (name: string) => categories.find((c) => c.name === name)!.id;

for (const [date, account, amount, payee, name] of history) {
  await repos.transactions.create({
    kind: isIncome(name) ? "income" : "expense",
    date, accountId: id(account), amount: String(amount), payee, splits: [{ categoryId: category(name) }],
  });
}
for (const [date, from, to, amount] of moves) {
  await repos.transactions.create({ kind: "transfer", date, accountId: id(from), toAccountId: id(to), amount: String(amount) });
}

const bill = (name: string, amountMinor: bigint, inDays: number, categoryName: string, kind: "expense" | "income" = "expense") =>
  repos.recurring.save(
    null,
    {
      name, kind, amountMinor, accountId: id("Everyday bank"), toAccountId: null, categoryId: category(categoryName),
      frequency: "monthly", interval: 1, anchorDate: addDays(today, inDays), endDate: null, autoPost: false,
    },
    today,
  );
await bill("Electricity", 680_000n, 3, "Electricity");
await bill("Internet", 499_000n, 5, "Internet");
await bill("Salary", 18_500_000n, 8, "Salary", "income");

for (const [name, categoryName, amountMinor] of [["Groceries", "Groceries", 3_000_000n], ["Transport", "Transport", 1_200_000n]] as const) {
  await repos.budgets.save(null, {
    name, period: "monthly", amountMinor, currency: "LKR", startDate: addDays(today, -60), endDate: null,
    rollover: false, reservesMoney: true, categoryIds: [category(categoryName)],
  });
}
const goal = await repos.goals.save(null, {
  name: "Emergency fund", targetMinor: 30_000_000n, currency: "LKR", targetDate: addMonths(today, 10), linkedAccountId: id("Rainy day"),
});
await repos.goals.contribute(goal, { amountMinor: 1_500_000n, date: addDays(today, -20), fromAccountId: id("Everyday bank") });

console.log("Seeded demo data.");
await pool.end();
