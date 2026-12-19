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
    <div className="grid gap-6">
      <div>
        <h1 className="font-display text-3xl">Import</h1>
        <p className="text-muted-foreground text-sm">
          Bank statements or exports from other apps. Each row becomes income or spending.{" "}
          <Link href="/inbox" className="text-primary underline underline-offset-4">
            Paste a bank message instead
          </Link>
        </p>
      </div>
      {accounts.length === 0 ? (
        <EmptyState title="Add an account first" body="Imports go into an account." href="/accounts/new" action="Add an account" />
      ) : (
        <Importer accounts={accounts.map(({ id, name }) => ({ id, name }))} />
      )}
      {batches.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-display text-xl">Past imports</h2>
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
