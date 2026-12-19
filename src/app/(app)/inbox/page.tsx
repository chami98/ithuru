import { Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SmsInbox } from "@/components/sms-inbox";
import { quickContext } from "@/server/quick-context";

export const metadata = { title: "Paste a message" };

export default async function InboxPage() {
  const context = await quickContext();
  return (
    <div className="max-w-form mx-auto grid w-full gap-5">
      <PageHeader title="Paste a message" back={{ href: "/import", label: "Import a file" }} />
      {context.accounts.length === 0 ? (
        <EmptyState icon={Wallet} title="Add an account first" body="Drafts are saved into an account." href="/accounts/new" action="Add an account" />
      ) : (
        <SmsInbox context={context} />
      )}
    </div>
  );
}
