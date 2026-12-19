import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { HomeSection } from "@/components/home-section";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { SetupChecklist, type Step } from "@/components/setup-checklist";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { goalProgress } from "@/domain/goals";
import { formatMoney } from "@/domain/money";
import { addDays } from "@/domain/text";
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
  const [budgets, goals, rules, recent, ...entered] = await Promise.all([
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
        <section aria-labelledby="safe-title" className="bg-card grid gap-3 rounded-xl border p-5 md:p-6">
          <h2 id="safe-title" className="text-muted-foreground text-sm font-medium">
            Safe to spend today
          </h2>
          <p className="font-display amount text-display text-subtle-foreground">{money(0n).replace(/[\d.,]+$/, "—")}</p>
          <p className="max-w-form text-sm">
            What you have, less upcoming bills, budget commitments and goal contributions, shared over the days until you are paid.
          </p>
          <Button asChild size="lg" className="justify-self-start">
            <Link href="/accounts/new">Add an account</Link>
          </Button>
        </section>
        <SetupChecklist steps={steps} userId={user.id} />
      </div>
    );
  }

  const lines = [
    { label: "In spendable accounts", sign: "", total: safe.totals.money, items: safe.items.money },
    { label: "Owed on credit cards", sign: "−", total: safe.totals.cards, items: safe.items.cards },
    { label: "Bills still to pay", sign: "−", total: safe.totals.bills, items: safe.items.bills },
    { label: "Goal money still to save", sign: "−", total: safe.totals.goalsDue, items: safe.items.goalsDue },
    { label: "Set aside for goals", sign: "−", total: safe.totals.setAside, items: safe.items.setAside },
    { label: "Reserved by budgets", sign: "−", total: safe.totals.reserved, items: safe.items.reserved },
  ];
  // The same figures as the full list, added up into four.
  const summary = [
    { label: "Balance after cards", value: money(safe.totals.money - safe.totals.cards) },
    { label: "Upcoming bills", value: `− ${money(safe.totals.bills)}` },
    { label: "Budget commitments", value: `− ${money(safe.totals.reserved)}` },
    { label: "Goal contributions", value: `− ${money(safe.totals.goalsDue + safe.totals.setAside)}` },
  ];
  const bills = safe.upcoming.filter((o) => o.kind !== "income" && o.dueDate <= addDays(safe.today, 7));
  const order = { over: 0, near: 1 } as Record<string, number>;
  const paced = [...budgets].sort((a, b) => (order[a.progress.state] ?? 2) - (order[b.progress.state] ?? 2)).slice(0, 4);

  return (
    <div className="grid gap-6">
      <PageHeader title="Home" />

      <section className="bg-card grid gap-6 rounded-xl border p-5 md:p-6 lg:grid-cols-2">
        <div className="grid content-start gap-2" aria-labelledby="safe-title" role="group">
          <h2 id="safe-title" className="text-muted-foreground text-sm font-medium">
            Safe to spend today
          </h2>
          <p className="font-display amount text-display break-words">
            <CountUp minor={safe.todayMinor.toString()} currency={safe.currency} />
          </p>
          {safe.shortfallMinor > 0n ? (
            <p className="text-destructive font-medium">⚠ Short by {money(safe.shortfallMinor)} before {formatDate(safe.windowEnd)}</p>
          ) : safe.overTodayMinor > 0n ? (
            <p className="text-warning font-medium">⚠ {money(safe.overTodayMinor)} over today’s share</p>
          ) : (
            <p className="font-medium">
              ✓ {money(safe.freeMinor)} is free for {safe.days} {safe.days === 1 ? "day" : "days"}
            </p>
          )}
          <p className="text-muted-foreground text-sm">
            {safe.nextIncome
              ? `Until ${safe.nextIncome.name} on ${formatDate(safe.nextIncome.date)}.`
              : `Until ${formatDate(safe.windowEnd)}, the end of your budget month.`}{" "}
            {!safe.nextIncome && (
              <Link href="/bills/new" className="text-link">
                Add your salary
              </Link>
            )}
          </p>
          {safe.missingRates.length > 0 && (
            <p className="text-warning text-sm font-medium">
              ⚠ {safe.missingRates.join(", ")} amounts are not counted.{" "}
              <Link href="/settings" className="underline underline-offset-4">
                Add an exchange rate
              </Link>
            </p>
          )}
        </div>

        <div className="grid content-start gap-3">
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            {summary.map((s) => (
              <div key={s.label} className="contents">
                <dt className="text-muted-foreground">{s.label}</dt>
                <dd className="amount text-right">{s.value}</dd>
              </div>
            ))}
          </dl>
          <details>
            <summary className="text-primary cursor-pointer py-1 text-sm font-medium">How this was worked out</summary>
            <div className="mt-2 grid text-sm">
              {lines.map((line) => (
                <details key={line.label} className="border-t py-2">
                  <summary className="flex cursor-pointer justify-between gap-3">
                    <span>
                      {line.sign} {line.label}
                    </span>
                    <span className="amount">{money(line.total)}</span>
                  </summary>
                  <ul className="text-muted-foreground mt-1 grid gap-1 pl-4">
                    {line.items.length === 0 && <li>Nothing</li>}
                    {line.items.map((item, i) => (
                      <li key={i}>
                        <Link href={item.href} className="flex justify-between gap-3 underline-offset-4 hover:underline pointer-coarse:min-h-10 pointer-coarse:items-center">
                          <span>{item.label}</span>
                          <span className="amount">{money(item.amountMinor)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t pt-2 font-medium">
                <dt>Free until {formatDate(safe.windowEnd)}</dt>
                <dd className="amount">{money(safe.freeMinor)}</dd>
                <dt>Already spent today from free money</dt>
                <dd className="amount">{money(safe.spentTodayMinor)}</dd>
              </dl>
              <p className="text-muted-foreground mt-2">
                Today = (free + spent today) ÷ {safe.days} days − spent today. Income you have not received yet is not counted.
              </p>
            </div>
          </details>
        </div>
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
