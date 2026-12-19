import { PiggyBank } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { ProgressBar } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { budgetStatus } from "@/lib/budget-text";
import { budgetOverview } from "@/server/planning";

export const metadata = { title: "Budgets" };

export default async function BudgetsPage() {
  const budgets = await budgetOverview();
  return (
    <div className="grid gap-5">
      <PageHeader
        title="Budgets"
        action={
          budgets.length > 0 && (
            <Button asChild>
              <Link href="/budgets/new">New budget</Link>
            </Button>
          )
        }
      />
      {budgets.length === 0 ? (
        <EmptyState icon={PiggyBank} title="No budgets yet" body="Set an amount for groceries or transport and see your pace." href="/budgets/new" action="Create a budget" />
      ) : (
        <ul className="grid gap-3">
          {budgets.map(({ budget, progress }) => {
            const status = budgetStatus(progress, budget.currency);
            const money = (minor: bigint) => formatMoney({ minor, currency: budget.currency });
            return (
              <li key={budget.id}>
                <Link href={`/budgets/${budget.id}`} className="bg-card lift focus-visible:ring-ring grid gap-2 rounded-xl border p-4 outline-none focus-visible:ring-2">
                  <span className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium">{budget.name}</span>
                    <span className="amount">
                      {money(progress.spentMinor)} of {money(progress.allocationMinor)}
                    </span>
                  </span>
                  <ProgressBar percent={progress.percent} marker={progress.elapsedPercent} warn={status.warn} label={`${budget.name}: ${progress.percent}% used`} />
                  <span className="text-sm font-medium">
                    <span aria-hidden>{status.icon} </span>
                    {status.text}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {formatDate(progress.period.start)} to {formatDate(progress.period.end)} · {progress.elapsedPercent}% of the time gone · forecast {money(progress.forecastMinor)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
