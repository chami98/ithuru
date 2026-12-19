import { ConfirmSubmit } from "@/components/submit-button";
import { PageHeader } from "@/components/page-header";
import { notFound } from "next/navigation";
import { DataForm } from "@/components/data-form";
import { requireUser } from "@/server/session";
import { removeRule, saveRule } from "../../plan-actions";
import { ruleFields } from "../fields";

export const metadata = { title: "Recurring item" };

export default async function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { repos, today } = await requireUser();
  const [rules, accounts, categories] = await Promise.all([repos.recurring.rules(), repos.accounts.list(today), repos.categories.list()]);
  const rule = rules.find((r) => r.id === id);
  if (!rule) notFound();
  return (
    <div className="max-w-form mx-auto grid w-full gap-8">
      <PageHeader title={rule.name} back={{ href: "/bills", label: "All bills" }} />
      <DataForm action={saveRule.bind(null, rule.id)} fields={ruleFields(accounts, categories, today, rule)} submitLabel="Save changes" />
      <form action={removeRule.bind(null, rule.id)}>
        <ConfirmSubmit confirm="Press again to delete this item">Delete recurring item</ConfirmSubmit>
        <p className="text-muted-foreground mt-2 text-sm">Payments already recorded are kept.</p>
      </form>
    </div>
  );
}
