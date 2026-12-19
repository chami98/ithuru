import { formatMoney } from "@/domain/money";
import type { TransactionRow } from "@/server/repos/transactions";

export const KIND_LABELS = {
  expense: "Expense",
  income: "Income",
  transfer: "Transfer",
  opening: "Opening balance",
  adjustment: "Adjustment",
} as const;

/** One transaction as the text shown in lists. */
export function describeRow(row: TransactionRow) {
  const transfer = row.kind === "transfer";
  const line = row.entries[0];
  const categories = row.splits.map((s) => s.category ?? "Uncategorised");
  const title = row.payee || (transfer ? "Transfer" : (categories[0] ?? KIND_LABELS[row.kind]));
  const detail = transfer
    ? `${row.entries[0]?.account} → ${row.entries[1]?.account}`
    : [categories.length > 1 ? `Split: ${categories.join(", ")}` : categories[0], line?.account].filter(Boolean).join(" · ");
  const amount = line
    ? formatMoney({
        minor: transfer && line.amountMinor < 0n ? -line.amountMinor : line.amountMinor,
        currency: line.currency,
      })
    : "";
  return { title, detail, amount, kind: KIND_LABELS[row.kind], kindKey: row.kind, category: row.splits[0]?.category ?? null };
}
