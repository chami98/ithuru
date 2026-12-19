import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Amount } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/server/session";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const { repos, today } = await requireUser();
  const accounts = await repos.accounts.list(today);

  const totals = new Map<string, bigint>();
  for (const a of accounts) totals.set(a.currency, (totals.get(a.currency) ?? 0n) + a.balanceMinor);

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl">Home</h1>
      {accounts.length === 0 ? (
        <EmptyState
          title="Start with an account"
          body="Add your wallet or bank account so balances can be worked out."
          href="/accounts/new"
          action="Add an account"
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Net balance</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {[...totals].map(([currency, minor]) => (
              <Amount key={currency} minor={minor} currency={currency} className="font-display text-4xl" />
            ))}
            <Link href="/accounts" className="text-primary text-sm underline underline-offset-4">
              See all accounts
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
