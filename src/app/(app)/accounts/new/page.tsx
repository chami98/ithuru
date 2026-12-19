import { AccountForm } from "@/components/account-form";
import { requireUser } from "@/server/session";
import { createAccount } from "../actions";

export const metadata = { title: "New account" };

export default async function NewAccountPage() {
  const { settings } = await requireUser();
  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl">New account</h1>
      <AccountForm action={createAccount} initial={{ currency: settings.baseCurrency }} submitLabel="Add account" />
    </div>
  );
}
