import { ConfirmSubmit } from "@/components/submit-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DataForm } from "@/components/data-form";
import { ProgressBar } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { goalProgress } from "@/domain/goals";
import { formatMoney } from "@/domain/money";
import { requireUser } from "@/server/session";
import { contribute, removeContribution, removeGoal, saveGoal } from "../../plan-actions";
import { goalFields } from "../fields";

export const metadata = { title: "Goal" };

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { repos, settings, today } = await requireUser();
  const [goal, accounts] = await Promise.all([repos.goals.list().then((all) => all.find((g) => g.id === id)), repos.accounts.list(today)]);
  if (!goal) notFound();
  const p = goalProgress(goal, goal.contributions, today, settings.monthStartDay);
  const money = (minor: bigint) => formatMoney({ minor, currency: goal.currency });
  const sources = goal.linkedAccountId ? accounts.filter((a) => a.id !== goal.linkedAccountId && a.currency === goal.currency) : [];

  return (
    <div className="max-w-form mx-auto grid w-full gap-8">
      <header className="grid gap-2">
        <Link href="/goals" className="text-link text-sm">
          All goals
        </Link>
        <h1 className="font-display text-h1">{goal.name}</h1>
        <p className="font-display amount text-display">{money(p.savedMinor)}</p>
        <ProgressBar percent={p.percent} label={`${p.percent}% saved`} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt>Target</dt>
          <dd className="amount text-right">{money(goal.targetMinor)}</dd>
          <dt>Still to save</dt>
          <dd className="amount text-right">{money(p.remainingMinor)}</dd>
          {p.requiredMonthlyMinor !== null && (
            <>
              <dt>Needed each month</dt>
              <dd className="amount text-right">{money(p.requiredMonthlyMinor)}</dd>
              <dt>Still needed this month</dt>
              <dd className="amount text-right">{money(p.stillNeededThisMonthMinor)}</dd>
            </>
          )}
          <dt>Projected finish</dt>
          <dd className="text-right">{p.projectedDate ? formatDate(p.projectedDate) : "Not enough saved yet"}</dd>
        </dl>
      </header>

      <section className="grid gap-3">
        <h2 className="font-display text-h3">Add money</h2>
        <DataForm
          key={goal.contributions.length}
          action={contribute.bind(null, goal.id)}
          submitLabel="Add contribution"
          fields={[
            { name: "amount", label: "Amount", type: "amount", currency: goal.currency, required: true, hint: "Use a minus sign to take money back out." },
            { name: "date", label: "Date", type: "date", value: today },
            {
              name: "fromAccountId",
              label: "Move it from",
              type: "select",
              value: "",
              hint: goal.linkedAccountId ? "Choosing an account records a transfer." : "Link the goal to an account to record transfers.",
              options: [{ value: "", label: "Set aside where it already is" }, ...sources.map((a) => ({ value: a.id, label: a.name }))],
            },
          ]}
        />
      </section>

      <section className="grid gap-2">
        <h2 className="font-display text-h3">Contributions</h2>
        {goal.contributions.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nothing yet. Add your first amount above.</p>
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {goal.contributions.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span>
                  <span className="block">{formatDate(c.date)}</span>
                  {c.transactionId ? (
                    <Link href={`/transactions/${c.transactionId}`} className="text-link text-sm">
                      Transfer
                    </Link>
                  ) : (
                    <span className="text-muted-foreground text-sm">Set aside</span>
                  )}
                </span>
                <span className="amount ml-auto">{money(c.amountMinor)}</span>
                <form action={removeContribution.bind(null, c.id)}>
                  <Button type="submit" variant="ghost" size="sm" aria-label={`Remove ${money(c.amountMinor)} from ${formatDate(c.date)}`}>
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="font-display text-h3">Edit</h2>
        <DataForm action={saveGoal.bind(null, goal.id)} fields={goalFields(accounts, settings.baseCurrency, goal)} submitLabel="Save goal" />
      </section>
      <form action={removeGoal.bind(null, goal.id)}>
        <ConfirmSubmit confirm="Press again to delete this goal">Delete goal</ConfirmSubmit>
        <p className="text-muted-foreground mt-2 text-sm">Transfers already made stay in your transactions.</p>
      </form>
    </div>
  );
}
