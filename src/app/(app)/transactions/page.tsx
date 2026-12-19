import { ArrowLeftRight, SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { TransactionFilters } from "@/components/transaction-filters";
import { TransactionList } from "@/components/transaction-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sortedByLabel } from "@/domain/categories";
import { formatDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { monthPeriod } from "@/domain/periods";
import { addDays } from "@/domain/text";
import { filterQuery, filtersFromParams, type FilterParams } from "@/domain/filters";
import { describeRow, KIND_LABELS } from "@/lib/describe";
import { requireUser } from "@/server/session";
import { removeView, saveView } from "./actions";

export const metadata = { title: "Transactions" };
const PAGE = 50;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<FilterParams> }) {
  const params = await searchParams;
  const { repos, settings, today } = await requireUser();
  const [accounts, categories, tags, views] = await Promise.all([
    repos.accounts.list(today),
    repos.categories.list(),
    repos.library.tags(),
    repos.library.views(),
  ]);
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const found = await repos.transactions.list({
    ...filtersFromParams(params, categories, settings.baseCurrency),
    limit: PAGE + 1,
    offset: (page - 1) * PAGE,
  });
  const query = filterQuery(params);
  const shown = found.slice(0, PAGE);

  // Each day's net of income and spending, over every matching row of that day, not just those on this page.
  const totals = new Map<string, Map<string, bigint>>();
  if (shown.length) {
    const filters = filtersFromParams(params, categories, settings.baseCurrency);
    const whole = await repos.transactions.list({ ...filters, from: shown.at(-1)!.date, to: shown[0]!.date });
    for (const row of whole) {
      if (row.kind !== "income" && row.kind !== "expense") continue;
      const day = totals.get(row.date) ?? new Map<string, bigint>();
      for (const e of row.entries) day.set(e.currency, (day.get(e.currency) ?? 0n) + e.amountMinor);
      totals.set(row.date, day);
    }
  }
  const rows = shown.map((row) => ({
    id: row.id,
    date: formatDate(row.date),
    dayTotal: [...(totals.get(row.date) ?? [])].map(([currency, minor]) => formatMoney({ minor, currency })).join(" · "),
    status: row.status,
    tags: row.tags,
    ...describeRow(row),
  }));
  const allCategories = [...sortedByLabel(categories, "expense"), ...sortedByLabel(categories, "income")];
  const pageLink = (n: number) => `/transactions?${query}${query ? "&" : ""}page=${n}`;

  const month = monthPeriod(today, settings.monthStartDay);
  const ranges = [
    { label: "This month", from: month.start, to: month.end },
    { label: "Last 30 days", from: addDays(today, -29), to: today },
    { label: "Any time", from: "", to: "" },
  ];

  // Nothing recorded and nothing asked for: there is nothing to search, filter or add from the header.
  const blank = rows.length === 0 && !query && page === 1;

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title="Transactions"
        action={
          !blank && (
            <Button asChild>
              <Link href="/transactions/new">New transaction</Link>
            </Button>
          )
        }
        menu={
          rows.length
            ? [
                { href: `/api/export/transactions?${query}`, label: "Export CSV", download: true },
                { href: "/transactions/duplicates", label: "Find duplicates" },
              ]
            : []
        }
      />

      {!blank && (
        <TransactionFilters
          params={params}
          accounts={accounts.map((a) => ({ value: a.id, label: a.name }))}
          categories={allCategories.map((c) => ({ value: c.id, label: c.label }))}
          kinds={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
          tags={tags.map((t) => ({ value: t.id, label: t.name }))}
          ranges={ranges}
        />
      )}

      {views.length > 0 && (
        <ul aria-label="Saved views" className="flex flex-wrap gap-2">
          {views.map((v) => (
            <li key={v.id} className="bg-card flex items-center rounded-md border">
              <Link href={`/transactions?${v.query}`} className="px-3 py-1.5 text-sm">
                {v.name}
              </Link>
              <form action={removeView.bind(null, v.id)}>
                <Button type="submit" variant="ghost" size="sm" aria-label={`Delete view ${v.name}`}>
                  ✕
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {query && (
        <form action={saveView.bind(null, query)} className="flex gap-2">
          <Input name="name" aria-label="Name for this view" placeholder="Name this view" required maxLength={40} className="h-8 w-40" />
          <Button type="submit" variant="outline" size="sm">
            Save view
          </Button>
        </form>
      )}
      {rows.length === 0 ? (
        query ? (
          <EmptyState icon={SearchX} title="Nothing matches" body="Try fewer filters." href="/transactions" action="Clear filters" />
        ) : (
          <EmptyState
            icon={ArrowLeftRight}
            title="No transactions yet"
            body={
              <>
                Record what you spend to see where it goes. <span className="pointer-coarse:hidden">Press N anywhere for quick add.</span>
              </>
            }
            href="/transactions/new"
            action="Add a transaction"
            secondary={{ href: "/import", label: "Import from CSV" }}
          />
        )
      ) : (
        <TransactionList rows={rows} categories={allCategories} />
      )}

      <nav aria-label="Pages" className="flex gap-4 text-sm">
        {page > 1 && (
          <Link href={pageLink(page - 1)} className="text-link">
            Newer
          </Link>
        )}
        {found.length > PAGE && (
          <Link href={pageLink(page + 1)} className="text-link">
            Older
          </Link>
        )}
      </nav>
    </div>
  );
}
