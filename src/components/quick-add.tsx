"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { v7 as uuidv7 } from "uuid";
import { quickAdd } from "@/app/(app)/transactions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { sortedByLabel } from "@/domain/categories";
import { formatDate } from "@/domain/dates";
import { formatMoney, toDecimalString } from "@/domain/money";
import { parseQuickAdd, type QuickContext } from "@/domain/quick-add";
import { enqueue } from "@/lib/offline-queue";
import { draftToQueued } from "@/lib/queued-draft";
import { undoToast } from "@/lib/undo-toast";

export const openQuickAdd = () => window.dispatchEvent(new Event("quick-add"));

export function QuickAdd({ context, userId }: { context: QuickContext; userId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<{ accountId?: string; categoryId?: string }>({});
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    const open = () => {
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input, textarea, select, [contenteditable=true]");
      if (e.key.toLowerCase() === "n" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("quick-add", open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("quick-add", open);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const draft = parseQuickAdd(text, context);
  const accountId = picked.accountId ?? draft.accountId ?? "";
  const account = context.accounts.find((a) => a.id === accountId);
  const kind = draft.kind;
  const categoryId = picked.categoryId ?? draft.categoryId ?? "";
  const categories = kind === "transfer" ? [] : sortedByLabel(context.categories, kind);
  const toName = context.accounts.find((a) => a.id === draft.toAccountId)?.name;
  const ready = draft.problems.length === 0 && draft.amountMinor !== null && account;

  const reset = () => {
    setText("");
    setPicked({});
    setError("");
  };

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || pending) return;
    const id = uuidv7();
    const amount = draft.amountMinor!;
    const keepForLater = async () => {
      await enqueue(draftToQueued(id, userId, draft, context, toDecimalString(amount, account.currency), picked));
      toast("Saved on this device. It will sync when you are back online.");
      reset();
      dialog.current?.close();
    };
    start(async () => {
      if (!navigator.onLine) return keepForLater();
      // A lost connection keeps the same id, so a save that did arrive is not repeated.
      const result = await quickAdd(
        id,
        {
          kind,
          date: draft.date,
          accountId,
          toAccountId: draft.toAccountId,
          amount: toDecimalString(amount, account.currency),
          payee: draft.payee,
          tags: draft.tags,
          splits: kind === "transfer" ? [] : [{ categoryId: categoryId || null }],
        },
        draft.tokens,
      ).catch(() => null);
      if (!result) return keepForLater();
      if (result.error) return setError(result.error);
      undoToast(`Added ${formatMoney({ minor: amount, currency: account.currency })}`, [id], "remove");
      for (const a of result.alerts ?? []) toast.warning(`${a.name} budget has reached ${a.threshold}%`, { duration: 10_000 });
      reset();
      dialog.current?.close();
    });
  }

  return (
    <>
      <Button
        onClick={openQuickAdd}
        size="lg"
        className="fixed right-6 bottom-6 z-20 hidden rounded-full shadow-lg md:inline-flex"
        aria-keyshortcuts="N"
      >
        <Plus aria-hidden /> Quick add <kbd className="border-primary-foreground/40 rounded border px-1.5 text-xs pointer-coarse:hidden">N</kbd>
      </Button>
      <dialog
        ref={dialog}
        onClose={reset}
        aria-labelledby="quick-add-title"
        className="bg-card text-foreground m-auto mt-[8vh] w-[min(32rem,calc(100vw-2rem))] rounded-xl border p-5 shadow-xl backdrop:bg-black/50"
      >
        <form onSubmit={save} className="grid gap-4">
          <h2 id="quick-add-title" className="font-display text-h2">
            Quick add
          </h2>
          <Input
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPicked({});
              setError("");
            }}
            aria-label="Amount, what it was for, and account"
            aria-describedby="quick-add-preview"
            placeholder="450 lunch cash"
            className="h-12 text-lg"
            autoComplete="off"
          />
          <div id="quick-add-preview" aria-live="polite" className="grid gap-3">
            {text.trim() === "" ? (
              <p className="text-muted-foreground text-sm">Try “salary +85000 bank” or “5000 bank to cash”.</p>
            ) : (
              <>
                <p>
                  <span className="font-medium capitalize">{kind}</span>
                  {" · "}
                  <span className="amount">
                    {draft.amountMinor === null ? "no amount yet" : formatMoney({ minor: draft.amountMinor, currency: account?.currency ?? draft.currency })}
                  </span>
                  {" · "}
                  {draft.date === context.today ? "Today" : formatDate(draft.date)}
                  {kind === "transfer" && ` · ${account?.name} → ${toName}`}
                  {draft.payee && ` · ${draft.payee}`}
                  {draft.tags.map((t) => ` #${t}`)}
                </p>
                {kind !== "transfer" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="grid gap-1 text-sm">
                      Category
                      <NativeSelect value={categoryId} onChange={(e) => setPicked({ ...picked, categoryId: e.target.value })}>
                        <NativeSelectOption value="">Uncategorised</NativeSelectOption>
                        {categories.map((c) => (
                          <NativeSelectOption key={c.id} value={c.id}>
                            {c.label}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      {draft.assumed.includes("category") && !picked.categoryId && <span className="text-muted-foreground">From your rules or past choices</span>}
                    </label>
                    <label className="grid gap-1 text-sm">
                      Account
                      <NativeSelect value={accountId} onChange={(e) => setPicked({ ...picked, accountId: e.target.value })}>
                        {context.accounts.map((a) => (
                          <NativeSelectOption key={a.id} value={a.id}>
                            {a.name}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      {draft.assumed.includes("account") && !picked.accountId && <span className="text-muted-foreground">Guessed. Check it.</span>}
                    </label>
                  </div>
                )}
                {draft.problems.map((p) => (
                  <p key={p} className="text-muted-foreground text-sm">
                    Needed: {p}
                  </p>
                ))}
              </>
            )}
          </div>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              Error: {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || pending}>
              {pending ? "Saving…" : "Save (Enter)"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
