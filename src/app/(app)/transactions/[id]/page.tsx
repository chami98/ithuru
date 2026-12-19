import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { TransactionForm, type TransactionValues } from "@/components/transaction-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/domain/dates";
import { toDecimalString } from "@/domain/money";
import { describeRow } from "@/lib/describe";
import { formOptions } from "@/server/form-options";
import { isUuid } from "@/server/repos";
import { NotFoundError } from "@/server/repos/context";
import { requireUser } from "@/server/session";
import { removeReceipt, saveAsTemplate, saveTransaction } from "../actions";

export const metadata = { title: "Transaction" };

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { repos } = await requireUser();
  const row = await repos.transactions.get(id).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });
  const text = describeRow(row);
  const [options, receipts] = await Promise.all([formOptions(), repos.transactions.receipts(id)]);
  const abs = (v: bigint, c: string) => toDecimalString(v < 0n ? -v : v, c);

  let editor: React.ReactNode = (
    <p className="text-muted-foreground">
      {text.kind} on {formatDate(row.date)}: {text.amount}. Balance entries cannot be edited; delete it and reconcile again.
    </p>
  );
  if (row.kind === "expense" || row.kind === "income" || row.kind === "transfer") {
    const from = row.entries[0]!;
    const to = row.kind === "transfer" ? row.entries[1]! : null;
    const initial: TransactionValues = {
      kind: row.kind,
      date: row.date,
      accountId: from.accountId,
      toAccountId: to?.accountId ?? "",
      amount: abs(from.amountMinor, from.currency),
      toAmount: to ? abs(to.amountMinor, to.currency) : "",
      payee: row.payee,
      note: row.note,
      status: row.status,
      tags: row.tags.join(", "),
      splits: row.splits.map((s) => ({ categoryId: s.categoryId ?? "", amount: abs(s.amountMinor, from.currency) })),
    };
    // Archived accounts stay selectable on the transactions already in them.
    for (const line of row.entries) {
      if (!options.accounts.some((a) => a.id === line.accountId)) {
        options.accounts.push({ id: line.accountId, name: line.account, currency: line.currency });
      }
    }
    editor = <TransactionForm key={row.id} action={saveTransaction.bind(null, row.id)} options={options} initial={initial} submitLabel="Save changes" />;
  }

  return (
    <div className="grid gap-8">
      <div>
        <Link href="/transactions" className="text-primary text-sm underline underline-offset-4">
          All transactions
        </Link>
        <h1 className="font-display text-3xl">{text.title}</h1>
      </div>
      {editor}

      {receipts.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-display text-xl">Receipts</h2>
          <ul className="grid gap-2">
            {receipts.map((r, i) => (
              <li key={r.id} className="flex items-center gap-3">
                <a href={`/api/receipts/${r.id}`} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                  Receipt {i + 1} ({r.mime === "application/pdf" ? "PDF" : "image"}, {Math.ceil(r.size / 1024)} KB)
                </a>
                <form action={removeReceipt.bind(null, r.id)}>
                  <Button variant="ghost" size="sm" type="submit">
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(row.kind === "expense" || row.kind === "income" || row.kind === "transfer") && (
        <form action={saveAsTemplate.bind(null, row.id)} className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <label htmlFor="template-name" className="text-sm font-medium">
              Save as template
            </label>
            <Input id="template-name" name="name" placeholder="Template name" required maxLength={40} />
          </div>
          <Button type="submit" variant="outline">
            Save template
          </Button>
        </form>
      )}
      <DeleteButton id={row.id} />
    </div>
  );
}
