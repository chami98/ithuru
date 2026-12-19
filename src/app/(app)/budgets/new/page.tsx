import { DataForm } from "@/components/data-form";
import { requireUser } from "@/server/session";
import { saveBudget } from "../../plan-actions";
import { budgetFields } from "../fields";

export const metadata = { title: "New budget" };

export default async function NewBudgetPage() {
  const { repos, settings, today } = await requireUser();
  const categories = await repos.categories.list();
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">New budget</h1>
      <DataForm action={saveBudget.bind(null, null)} fields={budgetFields(categories, settings.baseCurrency, today)} submitLabel="Create budget" />
    </div>
  );
}
