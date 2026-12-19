import "server-only";
import type { FormOptions } from "@/components/transaction-form";
import { sortedByLabel } from "@/domain/categories";
import { requireUser } from "./session";

export async function formOptions(): Promise<FormOptions> {
  const { repos, today } = await requireUser();
  const [accounts, categories, payees] = await Promise.all([
    repos.accounts.list(today),
    repos.categories.list(),
    repos.library.payees(),
  ]);
  return {
    accounts: accounts.map(({ id, name, currency }) => ({ id, name, currency })),
    categories: { expense: sortedByLabel(categories, "expense"), income: sortedByLabel(categories, "income") },
    payees: payees.map((p) => p.name),
  };
}
