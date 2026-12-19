import { ChartColumn } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { Chart, type ChartRow } from "@/components/charts";
import { EmptyState } from "@/components/empty-state";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { withDescendants } from "@/domain/categories";
import { formatMoney, toDecimalString } from "@/domain/money";
import { byCategory, inBase, monthLabel, recentMonths, total, within } from "@/domain/reports";
import { requireUser } from "@/server/session";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { repos, settings, today } = await requireUser();
  const currency = settings.baseCurrency;
  const months = recentMonths(today, settings.monthStartDay, 6);
  const asked = (await searchParams).month;
  const chosen = months.find((m) => m.start === asked) ?? months[months.length - 1]!;
  const before = months[months.indexOf(chosen) - 1];

  const [rawLines, rawMoves, categories, rates, accounts] = await Promise.all([
    repos.reports.lines(months[0]!.start, months[5]!.end),
    repos.reports.movements(months[5]!.end),
    repos.categories.list({ includeArchived: true }),
    repos.settings.rates(),
    repos.accounts.list(today),
  ]);
  const lines = inBase(rawLines, currency, rates);
  const moves = inBase(rawMoves, currency, rates);
  const missing = [...new Set([...lines.missing, ...moves.missing])];

  const money = (v: bigint) => formatMoney({ minor: v, currency });
  // Only used to draw shapes. Every number shown as text comes from the integers.
  const draw = (v: bigint) => Number(toDecimalString(v, currency));
  const byId = new Map(categories.map((c) => [c.id, c]));
  const topLevel = (id: string | null) => {
    let found = id ? byId.get(id) : undefined;
    while (found?.parentId) found = byId.get(found.parentId);
    return found?.id ?? null;
  };
  const link = (p: { start: string; end: string }, extra = "") => `/transactions?from=${p.start}&to=${p.end}${extra}`;

  const perMonth = months.map((m) => {
    const mine = within(lines.rows, m);
    return { m, income: total(mine.filter((l) => l.kind === "income")), expense: total(mine.filter((l) => l.kind === "expense")) };
  });
  const incomeExpense: ChartRow[] = perMonth.map(({ m, income, expense }) => ({
    label: monthLabel(m), href: link(m), a: draw(income), b: draw(expense), aText: money(income), bText: money(expense),
  }));

  // Net worth at the end of each month (today for the current one).
  const worth = months.map((m) => {
    const value = total(moves.rows.filter((r) => r.date <= (m.end < today ? m.end : today)));
    return { m, value };
  });
  const balanceRows: ChartRow[] = worth.map(({ m, value }) => ({ label: monthLabel(m), href: link(m), a: draw(value), aText: money(value) }));

  // Cash flow: what actually entered and left spendable accounts, including transfers to elsewhere.
  const spendable = new Set(accounts.filter((a) => a.includeInSafe).map((a) => a.id));
  const flow = months.map((m) => {
    const mine = within(moves.rows, m).filter((r) => spendable.has(r.accountId) && r.kind !== "opening" && r.kind !== "adjustment");
    const into = total(mine.filter((r) => r.amountMinor > 0n));
    const out = -total(mine.filter((r) => r.amountMinor < 0n));
    return { m, into, out };
  });
  const flowRows: ChartRow[] = flow.map(({ m, into, out }) => ({
    label: monthLabel(m), href: link(m), a: draw(into), b: draw(out), aText: money(into), bText: money(out),
  }));

  const spendIn = (p: typeof chosen) => byCategory(within(lines.rows, p).filter((l) => l.kind === "expense"), topLevel);
  const now = spendIn(chosen);
  const previous = before ? spendIn(before) : [];
  const nameOf = (id: string | null) => (id ? (byId.get(id)?.name ?? "Unknown") : "Uncategorised");
  const categoryLink = (id: string | null) =>
    link(chosen, `&kind=expense${id ? `&category=${withDescendants(id, categories).join(",")}` : ""}`);
  const largest = now[0]?.amountMinor ?? 0n;
  const compared = [...new Set([...now, ...previous].map((c) => c.categoryId))];
  const amountFor = (list: typeof now, id: string | null) => list.find((c) => c.categoryId === id)?.amountMinor ?? 0n;

  const table = (caption: string, heads: string[], body: { key: string; href: string; cells: string[] }[]) => (
    <div className="bg-card overflow-x-auto rounded-xl border" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b">
            {heads.map((h, i) => (
              <th key={h} scope="col" className={i ? "p-2 text-right font-medium" : "p-2 text-left font-medium"}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row) => (
            <tr key={row.key} className="border-b last:border-0">
              <th scope="row" className="p-2 text-left font-normal">
                <Link href={row.href} className="text-link">
                  {row.cells[0]}
                </Link>
              </th>
              {row.cells.slice(1).map((cell, i) => (
                <td key={i} className="amount p-2 text-right whitespace-nowrap">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <PageHeader title="Reports" description={`Last six budget months in ${currency}. Transfers never count as income or spending.`} />
        {missing.length > 0 && (
          <p className="text-sm font-medium">
            ⚠ Amounts in {missing.join(", ")} are left out.{" "}
            <Link href="/settings" className="underline underline-offset-4">
              Add an exchange rate
            </Link>
          </p>
        )}
      </div>

      {lines.rows.length === 0 && moves.rows.length === 0 ? (
        <EmptyState icon={ChartColumn} secondary={{ href: "/import", label: "Import from CSV" }} title="Nothing to report yet" body="Reports appear once you have added some transactions." href="/transactions/new" action="Add a transaction" />
      ) : (
        <>
          <section className="grid gap-3">
            <h2 className="font-display text-h3">Income and spending</h2>
            <Chart type="bars" rows={incomeExpense} names={["Income", "Spending"]} />
            {table("Income and spending by month", ["Month", "Income", "Spending"], perMonth.map((r) => ({ key: r.m.start, href: link(r.m), cells: [monthLabel(r.m), money(r.income), money(r.expense)] })))}
          </section>

          <section className="grid gap-3">
            <h2 className="font-display text-h3">Where it went</h2>
            <form method="get" className="flex items-end gap-2">
              <label className="grid gap-1 text-sm">
                Month
                <NativeSelect name="month" defaultValue={chosen.start}>
                  {months.map((m) => (
                    <NativeSelectOption key={m.start} value={m.start}>
                      {monthLabel(m)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button type="submit" variant="outline">
                Show
              </Button>
            </form>
            {now.length === 0 ? (
              <p className="text-muted-foreground text-sm">No spending in {monthLabel(chosen)}.</p>
            ) : (
              <ul className="bg-card divide-y rounded-xl border">
                {now.map((c) => (
                  <li key={c.categoryId ?? "none"}>
                    <Link href={categoryLink(c.categoryId)} className="hover:bg-muted grid gap-1 px-3 py-2">
                      <span className="flex justify-between gap-2 text-sm">
                        <span>{nameOf(c.categoryId)}</span>
                        <span className="amount">{money(c.amountMinor)}</span>
                      </span>
                      <span aria-hidden className="h-2 rounded-r" style={{ background: "var(--series-1)", width: `${largest > 0n ? Number((c.amountMinor * 100n) / largest) : 0}%` }} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {before && compared.length > 0 && (
            <section className="grid gap-3">
              <h2 className="font-display text-h3">
                {monthLabel(chosen)} against {monthLabel(before)}
              </h2>
              {table(
                "Spending by category compared with the month before",
                ["Category", monthLabel(chosen), monthLabel(before), "Change"],
                compared.map((id) => {
                  const change = amountFor(now, id) - amountFor(previous, id);
                  return {
                    key: id ?? "none",
                    href: categoryLink(id),
                    cells: [nameOf(id), money(amountFor(now, id)), money(amountFor(previous, id)), `${change > 0n ? "▲ +" : change < 0n ? "▼ " : ""}${money(change)}`],
                  };
                }),
              )}
              <Link href={`/review/${chosen.start.slice(0, 7)}`} className="text-link text-sm">
                Read the review of {monthLabel(chosen)}
              </Link>
            </section>
          )}

          <section className="grid gap-3">
            <h2 className="font-display text-h3">Balance trend</h2>
            <p className="text-muted-foreground text-sm">Everything you have minus everything you owe, at each month end.</p>
            <Chart type="line" rows={balanceRows} names={["Net balance"]} />
            {table("Net balance by month", ["Month", "Net balance"], worth.map((r) => ({ key: r.m.start, href: link(r.m), cells: [monthLabel(r.m), money(r.value)] })))}
          </section>

          <section className="grid gap-3">
            <h2 className="font-display text-h3">Cash flow</h2>
            <p className="text-muted-foreground text-sm">Money into and out of your spendable accounts, including transfers.</p>
            <Chart type="bars" rows={flowRows} names={["Money in", "Money out"]} />
            {table("Cash flow by month", ["Month", "In", "Out", "Net"], flow.map((r) => ({ key: r.m.start, href: link(r.m), cells: [monthLabel(r.m), money(r.into), money(r.out), money(r.into - r.out)] })))}
          </section>
        </>
      )}
    </div>
  );
}
