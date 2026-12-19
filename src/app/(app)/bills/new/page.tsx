import { Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { DataForm } from "@/components/data-form";
import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/server/session";
import { saveRule } from "../../plan-actions";
import { ruleFields } from "../fields";

export const metadata = { title: "New recurring item" };

export default async function NewBillPage() {
  const { repos, today } = await requireUser();
  const [accounts, categories] = await Promise.all([repos.accounts.list(today), repos.categories.list()]);
  if (!accounts.length) return <EmptyState icon={Wallet} title="Add an account first" body="Bills are paid from an account." href="/accounts/new" action="Add an account" />;
  return (
    <div className="max-w-form mx-auto grid w-full gap-5">
      <PageHeader title="New recurring item" back={{ href: "/bills", label: "All bills" }} />
      <DataForm action={saveRule.bind(null, null)} fields={ruleFields(accounts, categories, today)} submitLabel="Save" />
    </div>
  );
}
