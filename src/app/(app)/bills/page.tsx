import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { addMonths } from "@/domain/recurrence";
import { addDays } from "@/domain/text";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/session";
import { loadSuggestions } from "@/server/subscriptions";
import { acceptSuggestion, dismissSuggestion, payBill, skipBill } from "../plan-actions";

export const metadata = { title: "Bills" };

export default async function BillsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { repos, today } = await requireUser();
  await repos.recurring.refresh(today);
  const asked = (await searchParams).month;
  const month = asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const first = `${month}-01`;
  const last = addDays(addMonths(first, 1), -1);
  const [inMonth, upcoming, rules] = await Promise.all([
    repos.recurring.occurrences(first, last),
    repos.recurring.occurrences(today, addDays(today, 45), { overdue: true }),
    repos.recurring.rules(),
  ]);
  const suggestions = await loadSuggestions();
  const unpaid = upcoming.filter((o) => o.state === "due");

  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: Number(last.slice(8)) }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T00:00:00Z`));
  const shift = (n: number) => `/bills?month=${addMonths(first, n).slice(0, 7)}`;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Bills"
        action={
          rules.length > 0 && (
            <Button asChild>
              <Link href="/bills/new">New recurring</Link>
            </Button>
          )
        }
      />

      {suggestions.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-display text-h3">Looks like a subscription</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {suggestions.map((s) => (
              <li key={s.key} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <span className="min-w-40 flex-1">
                  <span className="block font-medium">{s.payee}</span>
                  <span className="text-muted-foreground text-sm">
                    {formatMoney({ minor: s.amountMinor, currency: s.currency })} {s.frequency}, seen {s.count} times. Next about{" "}
                    {formatDate(s.nextDate)}.
                  </span>
                </span>
                <form action={acceptSuggestion.bind(null, s.key)}>
                  <SubmitButton size="sm">
                    Add as recurring
                  </SubmitButton>
                </form>
                <form action={dismissSuggestion.bind(null, s.key)}>
                  <SubmitButton size="sm" variant="ghost">
                    Not one
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {rules.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Nothing recurring yet" body="Add rent, internet or your salary so they can be planned for." href="/bills/new" action="Add a bill or salary" />
      ) : (
        <>
          <section className="grid gap-2">
            <h2 className="font-display text-h3">Coming up</h2>
            {unpaid.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nothing due in the next 45 days.</p>
            ) : (
              <ul className="bg-card divide-y rounded-xl border">
                {unpaid.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                    <span className="min-w-32 flex-1">
                      <span className="block font-medium">{o.name}</span>
                      <span className={cn("text-sm", o.dueDate < today ? "text-destructive font-medium" : "text-muted-foreground")}>
                        {o.dueDate < today ? "⚠ Overdue since " : "Due "}
                        {formatDate(o.dueDate)}
                      </span>
                    </span>
                    <span className="amount">
                      {o.kind === "income" ? "+" : ""}
                      {formatMoney({ minor: o.amountMinor, currency: o.currency })}
                    </span>
                    <form action={payBill.bind(null, o.id)}>
                      <SubmitButton size="sm" aria-label={`Record ${o.name} due ${formatDate(o.dueDate)}`}>
                        {o.kind === "income" ? "Received" : "Paid"}
                      </SubmitButton>
                    </form>
                    <form action={skipBill.bind(null, o.id, true)}>
                      <SubmitButton size="sm" variant="ghost" aria-label={`Skip ${o.name} due ${formatDate(o.dueDate)}`}>
                        Skip
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="grid gap-2">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-h3">{monthName}</h2>
              <span className="flex gap-4 text-sm">
                <Link href={shift(-1)} className="text-link">
                  Previous
                </Link>
                <Link href={shift(1)} className="text-link">
                  Next
                </Link>
              </span>
            </div>
            <table className="bg-card w-full table-fixed border-collapse overflow-hidden rounded-xl border text-sm">
              <caption className="sr-only">Recurring items due in {monthName}</caption>
              <thead>
                <tr>
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                    <th key={d} scope="col" className="text-muted-foreground border p-1 font-medium">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week, i) => (
                  <tr key={i}>
                    {week.map((date, j) => (
                      <td key={j} className={cn("h-16 border p-1 align-top", date === today && "bg-accent")}>
                        {date && (
                          <>
                            <span className={cn(date === today && "font-bold")}>{Number(date.slice(8))}</span>
                            {date === today && <span className="sr-only"> (today)</span>}
                            {inMonth
                              .filter((o) => o.dueDate === date)
                              .map((o) => (
                                <span key={o.id} className="block truncate text-xs" title={`${o.name}: ${o.state}`}>
                                  <span aria-hidden>{o.state === "posted" ? "✓ " : o.state === "skipped" ? "– " : "● "}</span>
                                  {o.name}
                                  <span className="sr-only">, {o.state === "posted" ? "paid" : o.state}</span>
                                </span>
                              ))}
                          </>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-muted-foreground text-sm">● due · ✓ paid · – skipped</p>
          </section>

          <section className="grid gap-2">
            <h2 className="font-display text-h3">All recurring</h2>
            <ul className="bg-card divide-y rounded-xl border">
              {rules.map((r) => (
                <li key={r.id}>
                  <Link href={`/bills/${r.id}`} className="hover:bg-muted flex justify-between gap-2 px-4 py-3">
                    <span>{r.name}</span>
                    <span className="text-muted-foreground text-sm">
                      {r.interval > 1 ? `Every ${r.interval} · ` : ""}
                      {r.frequency} ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
