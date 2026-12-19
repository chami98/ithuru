import { notFound } from "next/navigation";
import { AccountForm } from "@/components/account-form";
import { Amount } from "@/components/money";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABELS } from "@/domain/accounts";
import { formatDate } from "@/domain/dates";
import { toDecimalString } from "@/domain/money";
import { isUuid } from "@/server/repos";
import { NotFoundError } from "@/server/repos/context";
import { requireUser } from "@/server/session";
import { setArchived, updateAccount } from "../actions";

export const metadata = { title: "Account" };

const KIND_LABELS = {
  expense: "Expense",
  income: "Income",
  transfer: "Transfer",
  opening: "Opening balance",
  adjustment: "Adjustment",
};

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { repos, today } = await requireUser();
  const account = await repos.accounts.get(id, today).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });
  const rows = await repos.accounts.register(id);

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <p className="text-muted-foreground text-sm">
          {ACCOUNT_TYPE_LABELS[account.type]}
          {account.archivedAt && " · Archived"}
        </p>
        <h1 className="font-display text-3xl">{account.name}</h1>
        <Amount minor={account.balanceMinor} currency={account.currency} className="font-display text-4xl" />
      </header>

      <section className="grid gap-3">
        <h2 className="font-display text-xl">Activity</h2>
        {rows.length === 0 ? (
          <p className="text-muted-foreground">Nothing recorded in this account yet.</p>
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                <span>
                  <span className="block">{r.note || KIND_LABELS[r.kind]}</span>
                  <span className="text-muted-foreground text-sm">{formatDate(r.date)}</span>
                </span>
                <Amount minor={r.amountMinor} currency={r.currency} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="font-display text-xl">Details</h2>
        <AccountForm
          key={account.id}
          editing
          action={updateAccount.bind(null, account.id)}
          submitLabel="Save changes"
          initial={{
            type: account.type,
            name: account.name,
            includeInSafe: account.includeInSafe ? "on" : "off",
            aliases: account.aliases.join(", "),
            creditLimit: account.creditLimitMinor === null ? "" : toDecimalString(account.creditLimitMinor, account.currency),
            statementDay: account.statementDay?.toString() ?? "",
            dueDay: account.dueDay?.toString() ?? "",
          }}
        />
      </section>

      <form action={setArchived.bind(null, account.id, !account.archivedAt)}>
        <Button type="submit" variant="outline">
          {account.archivedAt ? "Restore account" : "Archive account"}
        </Button>
        <p className="text-muted-foreground mt-2 text-sm">Archiving hides the account. Its history is kept.</p>
      </form>
    </div>
  );
}
