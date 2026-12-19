import { DataForm } from "@/components/data-form";
import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/server/session";
import { saveRule } from "../../plan-actions";
import { ruleFields } from "../fields";

export const metadata = { title: "New recurring item" };

export default async function NewBillPage() {
  const { repos, today } = await requireUser();
  const [accounts, categories] = await Promise.all([repos.accounts.list(today), repos.categories.list()]);
  if (!accounts.length) return <EmptyState title="Add an account first" body="Bills are paid from an account." href="/accounts/new" action="Add an account" />;
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">New recurring item</h1>
      <DataForm action={saveRule.bind(null, null)} fields={ruleFields(accounts, categories, today)} submitLabel="Save" />
    </div>
  );
}
