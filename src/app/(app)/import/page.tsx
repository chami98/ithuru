import { Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Importer } from "@/components/importer";
import { Button } from "@/components/ui/button";
import { formatDate, todayIn } from "@/domain/dates";
import { requireUser } from "@/server/session";
import { undoImport } from "./actions";

export const metadata = { title: "Import" };

export default async function ImportPage() {
  const { repos, today, settings } = await requireUser();
  const [accounts, batches] = await Promise.all([repos.accounts.list(today), repos.capture.batches()]);
  return (
    <div className="max-w-form mx-auto grid w-full gap-6">
      <PageHeader
        title="Import"
        description={
          <>
            Bank statements or exports from other apps. Each row becomes income or spending.{" "}
            <Link href="/inbox" className="text-link">
              Paste a bank message instead
            </Link>
          </>
        }
      />
      {accounts.length === 0 ? (
        <EmptyState icon={Wallet} title="Add an account first" body="Imports go into an account." href="/accounts/new" action="Add an account" />
      ) : (
        <Importer accounts={accounts.map(({ id, name }) => ({ id, name }))} />
      )}
      {batches.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-display text-h3">Past imports</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{b.fileName}</span>
                  <span className="text-muted-foreground">
                    {formatDate(todayIn(settings.timezone, b.createdAt))} · {b.rowCount} into {b.account}
                  </span>
                </span>
                {b.undoneAt ? (
                  <span className="text-muted-foreground">Undone</span>
                ) : (
                  <form action={undoImport.bind(null, b.id)}>
                    <Button type="submit" variant="outline" size="sm" aria-label={`Undo import of ${b.fileName}`}>
                      Undo
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
