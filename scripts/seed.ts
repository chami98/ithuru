/** Fake demo data. Safe to re-run: it replaces the demo user. */
import "dotenv/config";

const { eq } = await import("drizzle-orm");
const { db, pool } = await import("../src/db/client");
const { user } = await import("../src/db/schema");
const { auth } = await import("../src/server/auth");
const { reposFor } = await import("../src/server/repos");
const { newAccountSchema } = await import("../src/domain/accounts");
const { todayIn } = await import("../src/domain/dates");

const email = "demo@ithuru.test";
const password = "demo-password-123";

await db.delete(user).where(eq(user.email, email));
const { user: demo } = await auth.api.signUpEmail({ body: { email, password, name: "Demo" } });
const repos = reposFor(demo.id);
const settings = await repos.settings.get();
await repos.settings.save({ baseCurrency: "LKR", timezone: "Asia/Colombo", monthStartDay: 25 });
await repos.settings.finishOnboarding();

const today = todayIn(settings.timezone);
const seedAccounts = [
  ["Cash wallet", "cash", "8300", "cash,wallet", true],
  ["Everyday bank", "bank", "142500", "bank", true],
  ["Rainy day", "savings", "210000", "savings", false],
  ["Blue card", "credit_card", "23400", "card", false],
] as const;
for (const [name, type, openingBalance, aliases, includeInSafe] of seedAccounts) {
  await repos.accounts.create(
    newAccountSchema.parse({
      name, type, openingBalance, aliases, includeInSafe,
      currency: "LKR", creditLimit: "", statementDay: "", dueDay: "",
    }),
    today,
  );
}

console.log(`Seeded. Sign in with ${email} / ${password}`);
await pool.end();
