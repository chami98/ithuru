import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { HomeSection } from "@/components/home-section";
import { PageHeader } from "@/components/page-header";
import { ProductTour } from "@/components/product-tour";
import { ProgressBar } from "@/components/progress-bar";
import { SetupChecklist, type Step } from "@/components/setup-checklist";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { goalProgress } from "@/domain/goals";
import { formatMoney } from "@/domain/money";
import { addDays } from "@/domain/text";
import { isLiability } from "@/domain/accounts";
import { toBase } from "@/domain/currency";
import { budgetStatus } from "@/lib/budget-text";
import { describeRow } from "@/lib/describe";
import { budgetOverview } from "@/server/planning";
import { loadSafeToSpend } from "@/server/safe";
import { requireUser } from "@/server/session";

export const metadata = { title: "Home" };

const ROW = "hover:bg-surface-2 flex justify-between gap-3 px-4 py-3 transition-colors";
const NOTHING = "text-muted-foreground px-4 py-3 text-sm";

export default async function HomePage() {
  const { repos, settings, today, user } = await requireUser();
  const safe = await loadSafeToSpend();
  const money = (minor: bigint) => formatMoney({ minor, currency: safe.currency });
  const [accounts, rates, budgets, goals, rules, recent, ...entered] = await Promise.all([
    repos.accounts.list(today),
    repos.settings.rates(),
    budgetOverview(),
    repos.goals.list(),
    repos.recurring.rules(),
    repos.transactions.list({ limit: 5 }),
    // An opening balance is not something the person has recorded yet.
    ...(["expense", "income", "transfer"] as const).map((kind) => repos.transactions.list({ kind, limit: 1 })),
  ]);

  const steps: Step[] = [
    { title: "Add an account", hint: "Cash, bank or card", href: "/accounts/new", done: safe.hasAccounts },
    { title: "Add or import transactions", hint: "Type one, or bring a bank file", href: "/import", done: entered.some((rows) => rows.length > 0) },
    { title: "Set a budget", hint: "Groceries is a good start", href: "/budgets/new", done: budgets.length > 0 },
    { title: "Add a bill", hint: "Or your salary", href: "/bills/new", done: rules.length > 0 },
  ];

  if (!safe.hasAccounts) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Home" />
      {settings.tourPending && <ProductTour />}
        <section data-tour="balance" aria-labelledby="balance-title" className="bg-card grid gap-3 rounded-xl border p-5 md:p-6">
          <h2 id="balance-title" className="text-muted-foreground text-sm font-medium">
            Total available balance
          </h2>
          <p className="font-display amount text-display text-subtle-foreground">{money(0n).replace(/[\d.,]+$/, "—")}</p>
          <p className="max-w-form text-sm">
            Everything in your cash, bank and savings accounts, added up.
          </p>
          <Button asChild size="lg" className="justify-self-start">
            <Link href="/accounts/new">Add an account</Link>
          </Button>
        </section>
        <SetupChecklist steps={steps} userId={user.id} />
      </div>
    );
  }

  // What is there to use: every open account except the ones that are money owed.
  const missingRates = new Set<string>();
  const inBase = (minor: bigint, currency: string) => {
    const value = toBase(minor, currency, safe.currency, rates);
    if (value === null) missingRates.add(currency);
    return value ?? 0n;
  };
  const held = accounts.filter((a) => !isLiability(a.type));
  const total = held.reduce((sum, a) => sum + inBase(a.balanceMinor, a.currency), 0n);
  const owed = accounts
    .filter((a) => isLiability(a.type) && a.balanceMinor < 0n)
    .reduce((sum, a) => sum + inBase(-a.balanceMinor, a.currency), 0n);
  const bills = safe.upcoming.filter((o) => o.kind !== "income" && o.dueDate <= addDays(safe.today, 7));
  const order = { over: 0, near: 1 } as Record<string, number>;
  const paced = [...budgets].sort((a, b) => (order[a.progress.state] ?? 2) - (order[b.progress.state] ?? 2)).slice(0, 4);

  return (
    <div className="grid gap-6">
      <PageHeader title="Home" />
      {settings.tourPending && <ProductTour />}

      <section data-tour="balance" aria-labelledby="balance-title" className="bg-card grid gap-6 rounded-xl border p-5 md:p-6 lg:grid-cols-2">
        <div className="grid content-start gap-2">
          <h2 id="balance-title" className="text-muted-foreground text-sm font-medium">
            Total available balance
          </h2>
          <p className="font-display amount text-h1 sm:text-display break-words">
            <CountUp minor={total.toString()} currency={safe.currency} />
          </p>
          <p className="text-muted-foreground text-sm">
            Across {held.length} {held.length === 1 ? "account" : "accounts"}.
            {owed > 0n && ` You also owe ${money(owed)} on cards and loans, not taken off this total.`}
          </p>
          {missingRates.size > 0 && (
            <p className="text-warning text-sm font-medium">
              ⚠ {[...missingRates].join(", ")} amounts are not counted.{" "}
              <Link href="/settings" className="underline underline-offset-4">
                Add an exchange rate
              </Link>
            </p>
          )}
        </div>

        <ul className="content-start divide-y text-sm">
          {held.map((a) => (
            <li key={a.id}>
              <Link href={`/accounts/${a.id}`} className="hover:bg-surface-2 flex justify-between gap-3 rounded-md px-2 py-2 pointer-coarse:min-h-10">
                <span className="min-w-0 truncate">{a.name}</span>
                <span className="amount shrink-0">{formatMoney({ minor: a.balanceMinor, currency: a.currency })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <SetupChecklist steps={steps} userId={user.id} />

      <div className="grid gap-6 md:grid-cols-2">
        <HomeSection title="Bills in the next 7 days" href="/bills" more="All bills">
          {bills.length === 0 && <p className={NOTHING}>Nothing due.</p>}
          {bills.map((o) => (
            <Link key={o.id} href="/bills" className={ROW}>
              <span>
                <span className="block">{o.name}</span>
                <span className="text-muted-foreground text-sm">
                  {o.dueDate < safe.today ? "⚠ Overdue since " : ""}
                  {formatDate(o.dueDate)}
                </span>
              </span>
              <span className="amount">{formatMoney({ minor: o.amountMinor, currency: o.currency })}</span>
            </Link>
          ))}
        </HomeSection>

        <HomeSection title="Budget pace" href="/budgets" more="All budgets">
          {paced.length === 0 && <p className={NOTHING}>No budgets yet.</p>}
          {paced.map(({ budget, progress }) => {
            const status = budgetStatus(progress, budget.currency);
            return (
              <Link key={budget.id} href={`/budgets/${budget.id}`} className="hover:bg-surface-2 grid gap-2 px-4 py-3 transition-colors">
                <span className="flex flex-wrap justify-between gap-2">
                  <span>{budget.name}</span>
                  <span className="text-sm font-medium">
                    <span aria-hidden>{status.icon} </span>
                    {status.text}
                  </span>
                </span>
                <ProgressBar percent={progress.percent} marker={progress.elapsedPercent} warn={status.warn} label={`${budget.name}: ${progress.percent}% used`} />
              </Link>
            );
          })}
        </HomeSection>

        <HomeSection title="Recent" href="/transactions" more="All transactions">
          {recent.length === 0 && <p className={NOTHING}>Nothing recorded yet.</p>}
          {recent.map((r) => {
            const text = describeRow(r);
            return (
              <Link key={r.id} href={`/transactions/${r.id}`} className={ROW}>
                <span className="min-w-0">
                  <span className="block truncate">{text.title}</span>
                  <span className="text-muted-foreground block truncate text-sm">{text.detail}</span>
                </span>
                <span className={r.kind === "income" ? "amount text-income shrink-0" : "amount shrink-0"}>{text.amount}</span>
              </Link>
            );
          })}
        </HomeSection>

        <HomeSection title="Goals" href="/goals" more="All goals">
          {goals.length === 0 && <p className={NOTHING}>No goals yet.</p>}
          {goals.slice(0, 3).map((goal) => {
            const progress = goalProgress(goal, goal.contributions, today, settings.monthStartDay);
            return (
              <Link key={goal.id} href={`/goals/${goal.id}`} className="hover:bg-surface-2 grid gap-2 px-4 py-3 transition-colors">
                <span className="flex flex-wrap justify-between gap-2">
                  <span>{goal.name}</span>
                  <span className="amount text-sm">
                    {formatMoney({ minor: progress.savedMinor, currency: goal.currency })} of {formatMoney({ minor: goal.targetMinor, currency: goal.currency })}
                  </span>
                </span>
                <ProgressBar percent={progress.percent} label={`${goal.name}: ${progress.percent}% saved`} />
              </Link>
            );
          })}
        </HomeSection>
      </div>

      <div className="flex gap-4 text-sm">
        <Link href="/reports" className="text-link">
          Reports
        </Link>
        <Link href={`/review/${safe.lastMonth}`} className="text-link">
          Last month’s review
        </Link>
      </div>
    </div>
  );
}
