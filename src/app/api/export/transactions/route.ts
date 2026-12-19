import { textCell } from "@/domain/csv";
import { filtersFromParams } from "@/domain/filters";
import { toDecimalString } from "@/domain/money";
import { reposFor } from "@/server/repos";
import { getSession } from "@/server/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const repos = reposFor(session.user.id);
  const [settings, categories] = await Promise.all([repos.settings.get(), repos.categories.list({ includeArchived: true })]);
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const rows = await repos.transactions.list(filtersFromParams(params, categories, settings.baseCurrency));

  const lines = ["Date,Type,Account,Amount,Currency,Category,Payee,Note,Tags,Status"];
  for (const r of rows) {
    // One row per category for split transactions, one per account for transfers.
    const parts = r.splits.length
      ? r.splits.map((s) => ({ ...r.entries[0]!, amountMinor: s.amountMinor, category: s.category ?? "" }))
      : r.entries.map((e) => ({ ...e, category: "" }));
    for (const p of parts) {
      lines.push(
        [
          r.date,
          r.kind,
          textCell(p.account),
          toDecimalString(p.amountMinor, p.currency),
          p.currency,
          textCell(p.category),
          textCell(r.payee),
          textCell(r.note),
          textCell(r.tags.join(" ")),
          r.status,
        ].join(","),
      );
    }
  }
  // The byte order mark lets Excel read Sinhala and Tamil text correctly.
  return new Response("\uFEFF" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ithuru-transactions.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
