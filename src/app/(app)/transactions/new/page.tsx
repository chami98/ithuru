import { Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { v7 as uuidv7 } from "uuid";
import { EmptyState } from "@/components/empty-state";
import { TransactionForm, type TransactionValues } from "@/components/transaction-form";
import { Button } from "@/components/ui/button";
import { toDecimalString } from "@/domain/money";
import { formOptions } from "@/server/form-options";
import { requireUser } from "@/server/session";
import Link from "next/link";
import { saveTransaction } from "../actions";

export const metadata = { title: "New transaction" };

export default async function NewTransactionPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { repos, today } = await requireUser();
  const [options, templates, { template }] = await Promise.all([formOptions(), repos.library.templates(), searchParams]);
  if (options.accounts.length === 0) {
    return <EmptyState icon={Wallet} title="Add an account first" body="Every transaction belongs to an account." href="/accounts/new" action="Add an account" />;
  }

  const picked = templates.find((t) => t.id === template)?.payload as Record<string, string> | undefined;
  const account = options.accounts.find((a) => a.id === picked?.accountId) ?? options.accounts[0]!;
  const initial: TransactionValues = {
    kind: (picked?.kind as TransactionValues["kind"]) ?? "expense",
    date: today,
    accountId: account.id,
    toAccountId: picked?.toAccountId ?? "",
    amount: picked ? toDecimalString(BigInt(picked.amountMinor ?? "0"), account.currency) : "",
    toAmount: "",
    payee: picked?.payee ?? "",
    note: picked?.note ?? "",
    status: "cleared",
    tags: picked?.tags ?? "",
    splits: [{ categoryId: picked?.categoryId ?? "", amount: "" }],
  };

  return (
    <div className="max-w-form mx-auto grid w-full gap-6">
      <PageHeader title="New transaction" back={{ href: "/transactions", label: "All transactions" }} />
      {templates.length > 0 && (
        <nav aria-label="Templates" className="flex flex-wrap gap-2">
          {templates.map((t) => (
            <Button key={t.id} asChild variant={t.id === template ? "secondary" : "outline"} size="sm">
              <Link href={`/transactions/new?template=${t.id}`}>Use “{t.name}”</Link>
            </Button>
          ))}
        </nav>
      )}
      <TransactionForm
        key={template ?? "blank"}
        action={saveTransaction.bind(null, null)}
        options={options}
        initial={initial}
        clientId={uuidv7()}
        submitLabel="Add transaction"
      />
    </div>
  );
}
