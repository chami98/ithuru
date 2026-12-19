import { PageHeader } from "@/components/page-header";
import { AccountForm } from "@/components/account-form";
import { requireUser } from "@/server/session";
import { createAccount } from "../actions";

export const metadata = { title: "New account" };

export default async function NewAccountPage() {
  const { settings } = await requireUser();
  return (
    <div className="max-w-form mx-auto grid w-full gap-6">
      <PageHeader title="New account" back={{ href: "/accounts", label: "All accounts" }} />
      <AccountForm action={createAccount} initial={{ currency: settings.baseCurrency }} submitLabel="Add account" />
    </div>
  );
}
