import { Archive, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Amount } from "@/components/money";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABELS } from "@/domain/accounts";
import { requireUser } from "@/server/session";

export const metadata = { title: "Accounts" };

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const archived = (await searchParams).archived === "1";
  const { repos, today } = await requireUser();
  const accounts = await repos.accounts.list(today, { archived });
  // Offer the archive only when there is something in it.
  const hasArchived = archived || (await repos.accounts.list(today, { archived: true })).length > 0;

  return (
    <div className="grid gap-6">
      <PageHeader
        title={archived ? "Archived accounts" : "Accounts"}
        action={
          !archived &&
          accounts.length > 0 && (
            <Button asChild>
              <Link href="/accounts/new">Add account</Link>
            </Button>
          )
        }
      />
      {accounts.length === 0 ? (
        archived ? (
          <EmptyState icon={Archive} title="Nothing archived" body="Archived accounts appear here." href="/accounts" action="Back to accounts" />
        ) : (
          <EmptyState icon={Wallet} title="No accounts yet" body="Add cash, a bank account, a card or a loan." href="/accounts/new" action="Add an account" />
        )
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {accounts.map((a) => (
            <li key={a.id}>
              <Link
                href={`/accounts/${a.id}`}
                className="hover:bg-muted focus-visible:ring-ring flex min-h-16 flex-wrap items-center justify-between gap-2 px-4 py-3 outline-none focus-visible:ring-2"
              >
                <span>
                  <span className="block font-medium">{a.name}</span>
                  <span className="text-muted-foreground text-sm">{ACCOUNT_TYPE_LABELS[a.type]}</span>
                </span>
                <span className="text-right">
                  <Amount minor={a.balanceMinor} currency={a.currency} className="block font-medium" />
                  {a.balanceMinor < 0n && <span className="text-muted-foreground text-sm">owed</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hasArchived && (
        <Link href={archived ? "/accounts" : "/accounts?archived=1"} className="text-link justify-self-start text-sm">
          {archived ? "Show active accounts" : "Show archived accounts"}
        </Link>
      )}
    </div>
  );
}
