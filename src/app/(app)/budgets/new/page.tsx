import { PageHeader } from "@/components/page-header";
import { DataForm } from "@/components/data-form";
import { requireUser } from "@/server/session";
import { saveBudget } from "../../plan-actions";
import { budgetFields } from "../fields";

export const metadata = { title: "New budget" };

export default async function NewBudgetPage() {
  const { repos, settings, today } = await requireUser();
  const categories = await repos.categories.list();
  return (
    <div className="max-w-form mx-auto grid w-full gap-5">
      <PageHeader title="New budget" back={{ href: "/budgets", label: "All budgets" }} />
      <DataForm action={saveBudget.bind(null, null)} fields={budgetFields(categories, settings.baseCurrency, today)} submitLabel="Create budget" />
    </div>
  );
}
