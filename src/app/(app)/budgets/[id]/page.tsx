import Link from "next/link";
import { notFound } from "next/navigation";
import { DataForm } from "@/components/data-form";
import { ProgressBar } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { sumBetween } from "@/domain/budgets";
import { formatDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { budgetStatus } from "@/lib/budget-text";
import { budgetOverview } from "@/server/planning";
import { requireUser } from "@/server/session";
import { removeBudget, saveBudget } from "../../plan-actions";
import { budgetFields } from "../fields";

export const metadata = { title: "Budget" };

export default async function BudgetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { repos, settings, today } = await requireUser();
  const [found, categories] = await Promise.all([budgetOverview().then((all) => all.find((b) => b.budget.id === id)), repos.categories.list()]);
  if (!found) notFound();
  const { budget, spend, progress } = found;
  const money = (minor: bigint) => formatMoney({ minor, currency: budget.currency });
  const status = budgetStatus(progress, budget.currency);
  const link = (from: string, to: string) =>
    `/transactions?kind=expense&from=${from}&to=${to}${budget.categoryIds.length ? `&category=${budget.categoryIds.join(",")}` : ""}`;

  const history = [progress.period];
  while (budget.period !== "once" && history.length < 6) {
    const previous = repos.budgets.periodBefore(budget, history[history.length - 1]!.start, settings.monthStartDay);
    if (previous.end < budget.startDate) break;
    history.push(previous);
  }

  return (
    <div className="grid gap-8">
      <header className="grid gap-2">
        <Link href="/budgets" className="text-primary text-sm underline underline-offset-4">
          All budgets
        </Link>
        <h1 className="font-display text-h1">{budget.name}</h1>
        <p className="font-display amount text-display">{money(progress.leftMinor)}</p>
        <p className="text-sm font-medium">
          <span aria-hidden>{status.icon} </span>
          {status.text}
        </p>
        <ProgressBar percent={progress.percent} marker={progress.elapsedPercent} warn={status.warn} label={`${progress.percent}% used`} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt>Spent</dt>
          <dd className="amount text-right">{money(progress.spentMinor)}</dd>
          <dt>Available this period</dt>
          <dd className="amount text-right">{money(progress.allocationMinor)}</dd>
          {progress.carriedMinor > 0n && (
            <>
              <dt>Of which carried over</dt>
              <dd className="amount text-right">{money(progress.carriedMinor)}</dd>
            </>
          )}
          <dt>Forecast by {formatDate(progress.period.end)}</dt>
          <dd className="amount text-right">{money(progress.forecastMinor)}</dd>
        </dl>
      </header>

      <section className="grid gap-2">
        <h2 className="font-display text-h3">Periods</h2>
        <ul className="bg-card divide-y rounded-xl border">
          {history.map((p) => (
            <li key={p.start}>
              <Link href={link(p.start, p.end)} className="hover:bg-muted flex flex-wrap justify-between gap-2 px-4 py-3">
                <span>
                  {formatDate(p.start)} to {formatDate(p.end)}
                </span>
                <span className="amount">{money(sumBetween(spend, p.start, p.end))} ›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-3">
        <h2 className="font-display text-h3">Edit</h2>
        <DataForm key={budget.id} action={saveBudget.bind(null, budget.id)} fields={budgetFields(categories, settings.baseCurrency, today, budget)} submitLabel="Save budget" />
      </section>
      <form action={removeBudget.bind(null, budget.id)}>
        <Button type="submit" variant="outline" className="text-destructive">
          Delete budget
        </Button>
        <p className="text-muted-foreground mt-2 text-sm">Your transactions are not affected.</p>
      </form>
    </div>
  );
}
