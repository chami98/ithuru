import { EmptyState } from "@/components/empty-state";
import { SmsInbox } from "@/components/sms-inbox";
import { quickContext } from "@/server/quick-context";

export const metadata = { title: "Paste a message" };

export default async function InboxPage() {
  const context = await quickContext();
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Paste a message</h1>
      {context.accounts.length === 0 ? (
        <EmptyState title="Add an account first" body="Drafts are saved into an account." href="/accounts/new" action="Add an account" />
      ) : (
        <SmsInbox context={context} />
      )}
    </div>
  );
}
