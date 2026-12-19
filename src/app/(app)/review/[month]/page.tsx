import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { withDescendants } from "@/domain/categories";
import { formatDate } from "@/domain/dates";
import { monthPeriod } from "@/domain/periods";
import { addMonths } from "@/domain/recurrence";
import { inBase, within } from "@/domain/reports";
import { monthReview } from "@/domain/review";
import { requireUser } from "@/server/session";

export const metadata = { title: "Month review" };

export default async function ReviewPage({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  const { repos, settings, today } = await requireUser();
  const start = `${month}-${String(settings.monthStartDay).padStart(2, "0")}`;
  const current = monthPeriod(start, settings.monthStartDay);
  const previous = monthPeriod(addMonths(start, -1), settings.monthStartDay);
  const [raw, categories, rates] = await Promise.all([
    repos.reports.lines(previous.start, current.end),
    repos.categories.list({ includeArchived: true }),
    repos.settings.rates(),
  ]);
  const { rows, missing } = inBase(raw, settings.baseCurrency, rates);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const topLevel = (id: string | null) => {
    let found = id ? byId.get(id) : undefined;
    while (found?.parentId) found = byId.get(found.parentId);
    return found?.id ?? null;
  };
  const sentences = monthReview({
    current: within(rows, current),
    previous: within(rows, previous),
    currency: settings.baseCurrency,
    categoryName: (id) => (id ? (byId.get(id)?.name ?? "Unknown") : "Uncategorised"),
    topLevel,
  });

  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Month review</h1>
      <p className="text-muted-foreground text-sm">
        {formatDate(current.start)} to {formatDate(current.end)}
        {current.end >= today && " · this month is still going"}
      </p>
      {missing.length > 0 && <p className="text-sm font-medium">⚠ Amounts in {missing.join(", ")} are left out for lack of an exchange rate.</p>}
      {sentences.length === 0 ? (
        <EmptyState title="Nothing recorded that month" body="Add or import transactions to get a review." href="/transactions/new" action="Add a transaction" />
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {sentences.map((s) => {
            const href = s.transactionId
              ? `/transactions/${s.transactionId}`
              : `/transactions?from=${current.start}&to=${current.end}${s.categoryId ? `&category=${withDescendants(s.categoryId, categories).join(",")}` : ""}`;
            return (
              <li key={s.text}>
                <Link href={href} className="hover:bg-muted flex justify-between gap-3 px-4 py-3">
                  <span>{s.text}</span>
                  <span aria-hidden>›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <nav aria-label="Months" className="flex gap-4 text-sm">
        <Link href={`/review/${previous.start.slice(0, 7)}`} className="text-primary underline underline-offset-4">
          Month before
        </Link>
        <Link href="/reports" className="text-primary underline underline-offset-4">
          All reports
        </Link>
      </nav>
    </div>
  );
}
