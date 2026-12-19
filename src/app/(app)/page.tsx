import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { formatDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { budgetStatus } from "@/lib/budget-text";
import { describeRow } from "@/lib/describe";
import { budgetOverview } from "@/server/planning";
import { loadSafeToSpend } from "@/server/safe";
import { requireUser } from "@/server/session";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const { repos } = await requireUser();
  const safe = await loadSafeToSpend();
  if (!safe.hasAccounts) {
    return (
      <div className="grid gap-6">
        <h1 className="font-display text-h1">Home</h1>
        <EmptyState title="Start with an account" body="Add your wallet or bank account so we can work out what is safe to spend." href="/accounts/new" action="Add an account" />
      </div>
    );
  }
  const [budgets, recent] = await Promise.all([budgetOverview(), repos.transactions.list({ limit: 5 })]);
  const alerts = budgets.filter((b) => b.progress.state === "near" || b.progress.state === "over");
  const money = (minor: bigint) => formatMoney({ minor, currency: safe.currency });

  const lines = [
    { label: "In spendable accounts", sign: "", total: safe.totals.money, items: safe.items.money },
    { label: "Owed on credit cards", sign: "−", total: safe.totals.cards, items: safe.items.cards },
    { label: "Bills still to pay", sign: "−", total: safe.totals.bills, items: safe.items.bills },
    { label: "Goal money still to save", sign: "−", total: safe.totals.goalsDue, items: safe.items.goalsDue },
    { label: "Set aside for goals", sign: "−", total: safe.totals.setAside, items: safe.items.setAside },
    { label: "Reserved by budgets", sign: "−", total: safe.totals.reserved, items: safe.items.reserved },
  ];

  return (
    <div className="grid gap-6">
      <h1 className="sr-only">Home</h1>
      <section aria-labelledby="safe-title" className="bg-card grid gap-2 rounded-xl border p-5">
        <h2 id="safe-title" className="text-muted-foreground text-sm font-medium">
          Safe to spend today
        </h2>
        <p className="font-display amount text-display break-words">{money(safe.todayMinor)}</p>
        {safe.shortfallMinor > 0n ? (
          <p className="text-destructive font-medium">⚠ Short by {money(safe.shortfallMinor)} before {formatDate(safe.windowEnd)}</p>
        ) : safe.overTodayMinor > 0n ? (
          <p className="text-warning font-medium">⚠ {money(safe.overTodayMinor)} over today’s share</p>
        ) : (
          <p className="text-sm">
            ✓ {money(safe.freeMinor)} is free for {safe.days} {safe.days === 1 ? "day" : "days"}
          </p>
        )}
        <p className="text-muted-foreground text-sm">
          {safe.nextIncome
            ? `Until ${safe.nextIncome.name} on ${formatDate(safe.nextIncome.date)}.`
            : `Until ${formatDate(safe.windowEnd)}, the end of your budget month.`}{" "}
          {!safe.nextIncome && (
            <Link href="/bills/new" className="text-primary underline underline-offset-4">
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

        <details className="mt-2">
          <summary className="text-primary min-h-8 cursor-pointer text-sm font-medium">How this was worked out</summary>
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
                      <Link href={item.href} className="flex justify-between gap-3 underline-offset-4 hover:underline">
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
      </section>

      {alerts.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-display text-h3">Budgets to watch</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {alerts.map(({ budget, progress }) => (
              <li key={budget.id}>
                <Link href={`/budgets/${budget.id}`} className="hover:bg-muted flex flex-wrap justify-between gap-2 px-4 py-3">
                  <span>{budget.name}</span>
                  <span className="text-sm font-medium">
                    <span aria-hidden>{budgetStatus(progress, budget.currency).icon} </span>
                    {budgetStatus(progress, budget.currency).text}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-2">
        <h2 className="font-display text-h3">Next two weeks</h2>
        {safe.upcoming.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No bills due.{" "}
            <Link href="/bills/new" className="text-primary underline underline-offset-4">
              Add a recurring bill
            </Link>
          </p>
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {safe.upcoming.map((o) => (
              <li key={o.id}>
                <Link href="/bills" className="hover:bg-muted flex justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block">{o.name}</span>
                    <span className="text-muted-foreground text-sm">
                      {o.dueDate < safe.today ? "⚠ Overdue since " : ""}
                      {formatDate(o.dueDate)}
                    </span>
                  </span>
                  <span className="amount">
                    {o.kind === "income" ? "+" : ""}
                    {formatMoney({ minor: o.amountMinor, currency: o.currency })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-2">
        <h2 className="font-display text-h3">Recent</h2>
        <ul className="bg-card divide-y rounded-xl border">
          {recent.map((r) => {
            const text = describeRow(r);
            return (
              <li key={r.id}>
                <Link href={`/transactions/${r.id}`} className="hover:bg-muted flex justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate">{text.title}</span>
                    <span className="text-muted-foreground block truncate text-sm">{text.detail}</span>
                  </span>
                  <span className="amount shrink-0">{text.amount}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {recent.length === 0 && (
          <Link href="/transactions/new" className="text-primary text-sm underline underline-offset-4">
            Add your first transaction
          </Link>
        )}
      </section>

      <p className="flex gap-4 text-sm">
        <Link href="/reports" className="text-primary underline underline-offset-4">
          Reports
        </Link>
        <Link href={`/review/${safe.lastMonth}`} className="text-primary underline underline-offset-4">
          Last month’s review
        </Link>
      </p>
    </div>
  );
}
