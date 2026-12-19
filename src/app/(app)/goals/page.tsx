import { Target } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { ProgressBar } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { goalProgress } from "@/domain/goals";
import { formatMoney } from "@/domain/money";
import { requireUser } from "@/server/session";

export const metadata = { title: "Goals" };

export default async function GoalsPage() {
  const { repos, settings, today } = await requireUser();
  const goals = await repos.goals.list();
  return (
    <div className="grid gap-5">
      <PageHeader
        title="Goals"
        action={
          goals.length > 0 && (
            <Button asChild>
              <Link href="/goals/new">New goal</Link>
            </Button>
          )
        }
      />
      {goals.length === 0 ? (
        <EmptyState icon={Target} title="No goals yet" body="An emergency fund, a trip or a new phone: see what to save each month." href="/goals/new" action="Set a goal" />
      ) : (
        <ul className="grid gap-3">
          {goals.map((g) => {
            const p = goalProgress(g, g.contributions, today, settings.monthStartDay);
            const money = (minor: bigint) => formatMoney({ minor, currency: g.currency });
            return (
              <li key={g.id}>
                <Link href={`/goals/${g.id}`} className="bg-card lift focus-visible:ring-ring grid gap-2 rounded-xl border p-4 outline-none focus-visible:ring-2">
                  <span className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium">{g.name}</span>
                    <span className="amount">
                      {money(p.savedMinor)} of {money(g.targetMinor)}
                    </span>
                  </span>
                  <ProgressBar percent={p.percent} label={`${g.name}: ${p.percent}% saved`} />
                  <span className="text-muted-foreground text-sm">
                    {p.remainingMinor === 0n
                      ? "✓ Reached"
                      : [
                          p.requiredMonthlyMinor !== null && `${money(p.requiredMonthlyMinor)} a month needed`,
                          p.projectedDate ? `on course for ${formatDate(p.projectedDate)}` : "add money to see a finish date",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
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
