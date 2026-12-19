import { CopyCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { DeleteButton } from "@/components/delete-button";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/domain/dates";
import { describeRow } from "@/lib/describe";
import { requireUser } from "@/server/session";
import { dismissDuplicate } from "../actions";

export const metadata = { title: "Duplicates" };

export default async function DuplicatesPage() {
  const { repos } = await requireUser();
  const pairs = await repos.transactions.duplicates();
  return (
    <div className="grid gap-5">
      <PageHeader title="Possible duplicates" back={{ href: "/transactions", label: "All transactions" }} />
      {pairs.length === 0 ? (
        <EmptyState icon={CopyCheck} title="No duplicates found" body="Matching amounts in the same account within two days show up here." href="/transactions" action="Back to transactions" />
      ) : (
        pairs.slice(0, 50).map(([a, b]) => (
          <section key={`${a.id}-${b.id}`} className="bg-card grid gap-3 rounded-xl border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {[a, b].map((row) => {
                const text = describeRow(row);
                return (
                  <div key={row.id} className="grid justify-items-start gap-1">
                    <Link href={`/transactions/${row.id}`} className="font-medium underline underline-offset-4">
                      {text.title}
                    </Link>
                    <p className="text-muted-foreground text-sm">
                      {formatDate(row.date)} · {text.detail}
                    </p>
                    <p className="amount">{text.amount}</p>
                    <DeleteButton id={row.id} />
                  </div>
                );
              })}
            </div>
            <form action={dismissDuplicate.bind(null, a.id, b.id)}>
              <Button type="submit" variant="secondary">
                Keep both
              </Button>
            </form>
          </section>
        ))
      )}
    </div>
  );
}
