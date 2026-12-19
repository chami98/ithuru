import { PageHeader } from "@/components/page-header";
import { DataForm } from "@/components/data-form";
import { requireUser } from "@/server/session";
import { saveGoal } from "../../plan-actions";
import { goalFields } from "../fields";

export const metadata = { title: "New goal" };

export default async function NewGoalPage() {
  const { repos, settings, today } = await requireUser();
  const accounts = await repos.accounts.list(today);
  return (
    <div className="max-w-form mx-auto grid w-full gap-5">
      <PageHeader title="New goal" back={{ href: "/goals", label: "All goals" }} />
      <DataForm action={saveGoal.bind(null, null)} fields={goalFields(accounts, settings.baseCurrency)} submitLabel="Create goal" />
    </div>
  );
}
