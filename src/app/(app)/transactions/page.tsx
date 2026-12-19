import { ArrowLeftRight, SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { TransactionList } from "@/components/transaction-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { sortedByLabel } from "@/domain/categories";
import { formatDate } from "@/domain/dates";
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
  const rows = found.slice(0, PAGE).map((row) => ({
    id: row.id,
    date: formatDate(row.date),
    status: row.status,
    tags: row.tags,
    ...describeRow(row),
  }));
  const allCategories = [...sortedByLabel(categories, "expense"), ...sortedByLabel(categories, "income")];
  const pageLink = (n: number) => `/transactions?${query}${query ? "&" : ""}page=${n}`;

  const select = (name: keyof FilterParams, label: string, options: { value: string; label: string }[]) => (
    <label className="grid gap-1 text-sm">
      {label}
      <NativeSelect name={name} defaultValue={params[name] ?? ""}>
        <NativeSelectOption value="">Any</NativeSelectOption>
        {options.map((o) => (
          <NativeSelectOption key={o.value} value={o.value}>
            {o.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  );
  const input = (name: keyof FilterParams, label: string, type = "text") => (
    <label className="grid gap-1 text-sm">
      {label}
      <Input name={name} type={type} defaultValue={params[name] ?? ""} inputMode={name === "min" || name === "max" ? "decimal" : undefined} />
    </label>
  );

  // Nothing recorded and nothing asked for: there is nothing to search, filter or add from the header.
  const blank = rows.length === 0 && !query && page === 1;

  return (
    <div className="grid gap-5">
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

      <form method="get" role="search" className={blank ? "hidden" : "grid gap-3"}>
        <div className="flex gap-2">
          <Input name="q" type="search" aria-label="Search payee, note, category or tag" placeholder="Search" defaultValue={params.q ?? ""} />
          <Button type="submit">Search</Button>
        </div>
        <details className="bg-card rounded-xl border p-3" open={query !== "" && query !== `q=${encodeURIComponent(params.q ?? "")}`}>
          <summary className="min-h-8 cursor-pointer text-sm font-medium">Filters</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {input("from", "From", "date")}
            {input("to", "To", "date")}
            {select("account", "Account", accounts.map((a) => ({ value: a.id, label: a.name })))}
            {select("category", "Category", allCategories.map((c) => ({ value: c.id, label: c.label })))}
            {select("kind", "Type", Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label })))}
            {select("status", "Status", ["pending", "cleared", "reconciled"].map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) })))}
            {select("tag", "Tag", tags.map((t) => ({ value: t.id, label: t.name })))}
            <div className="grid grid-cols-2 gap-2">
              {input("min", "At least")}
              {input("max", "At most")}
            </div>
            <Button type="submit" variant="secondary">
              Apply filters
            </Button>
            <Button asChild variant="ghost">
              <Link href="/transactions">Clear</Link>
            </Button>
          </div>
        </details>
      </form>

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
