"use client";

import { useEffect, useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryLabel } from "@/domain/categories";
import { formatMoney, toDecimalString } from "@/domain/money";
import { parseQuickAdd } from "@/domain/quick-add";
import { todayIn } from "@/domain/dates";
import { enqueue, loadContext, queued, type Queued, type SavedContext } from "@/lib/offline-queue";
import { draftToQueued } from "@/lib/queued-draft";

export function OfflineEntry() {
  const [saved, setSaved] = useState<SavedContext | null | undefined>(undefined);
  const [waiting, setWaiting] = useState<Queued[]>([]);
  const [text, setText] = useState("");

  useEffect(() => {
    const found = loadContext();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only readable after mounting
    setSaved(found);
    if (found) void queued(found.userId).then(setWaiting);
    // A full reload leaves the cached offline page for the real one.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    const back = () => window.location.assign("/");
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, []);

  if (saved === undefined) return <p>Loading…</p>;
  if (!saved || !saved.context.accounts.length) {
    return <p>Open Ithuru once while connected, then you can add entries without a connection.</p>;
  }

  const context = { ...saved.context, today: todayIn(saved.timezone) };
  const draft = parseQuickAdd(text, context);
  const ready = draft.problems.length === 0 && draft.amountMinor !== null && draft.accountId;
  const account = context.accounts.find((a) => a.id === draft.accountId);

  return (
    <div className="grid gap-4">
      <form
        className="grid gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ready) return;
          await enqueue(draftToQueued(uuidv7(), saved.userId, draft, context, toDecimalString(draft.amountMinor!, draft.currency)));
          setText("");
          setWaiting(await queued(saved.userId));
        }}
      >
        <label htmlFor="offline-add" className="text-sm font-medium">
          Amount, what it was for, and account
        </label>
        <Input id="offline-add" value={text} onChange={(e) => setText(e.target.value)} placeholder="450 lunch cash" className="h-12 text-lg" autoComplete="off" />
        <p aria-live="polite" className="text-muted-foreground min-h-5 text-sm">
          {text &&
            (ready
              ? `${draft.kind} · ${formatMoney({ minor: draft.amountMinor!, currency: draft.currency })} · ${
                  draft.categoryId ? categoryLabel(draft.categoryId, context.categories) : "Uncategorised"
                } · ${account?.name}`
              : draft.problems[0])}
        </p>
        <Button type="submit" size="lg" disabled={!ready}>
          Save on this device
        </Button>
      </form>
      {waiting.length > 0 && (
        <section className="bg-card rounded-xl border p-3">
          <p role="status" className="font-medium">
            {waiting.length} waiting to sync
          </p>
          <ul className="text-sm">
            {waiting.map((w) => (
              <li key={w.id}>{w.label}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
