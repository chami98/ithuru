import { DataForm } from "@/components/data-form";
import { requireUser } from "@/server/session";
import { saveGoal } from "../../plan-actions";
import { goalFields } from "../fields";

export const metadata = { title: "New goal" };

export default async function NewGoalPage() {
  const { repos, settings, today } = await requireUser();
  const accounts = await repos.accounts.list(today);
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">New goal</h1>
      <DataForm action={saveGoal.bind(null, null)} fields={goalFields(accounts, settings.baseCurrency)} submitLabel="Create goal" />
    </div>
  );
}
