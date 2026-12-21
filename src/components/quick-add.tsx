"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { v7 as uuidv7 } from "uuid";
import { quickAdd } from "@/app/(app)/transactions/actions";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { sortedByLabel } from "@/domain/categories";
import { formatDate } from "@/domain/dates";
import { formatMoney, parseAmount, toDecimalString } from "@/domain/money";
import { parseQuickAdd, type QuickContext } from "@/domain/quick-add";
import { enqueue } from "@/lib/offline-queue";
import { draftToQueued } from "@/lib/queued-draft";
import { undoToast } from "@/lib/undo-toast";

export const openQuickAdd = () => window.dispatchEvent(new Event("quick-add"));

export function QuickAdd({ context, userId }: { context: QuickContext; userId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<{ accountId?: string; categoryId?: string; amount?: string; date?: string }>({});
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const open = () => setOpen(true);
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

  // The contents exist only while open, so their labels never clash with the page underneath.
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  const draft = parseQuickAdd(text, context);
  const accountId = picked.accountId ?? draft.accountId ?? "";
  const account = context.accounts.find((a) => a.id === accountId);
  const kind = draft.kind;
  const categoryId = picked.categoryId ?? draft.categoryId ?? "";
  const categories = kind === "transfer" ? [] : sortedByLabel(context.categories, kind);
  const toName = context.accounts.find((a) => a.id === draft.toAccountId)?.name;
  // Anything changed below the box wins over what was read from it.
  const date = picked.date || draft.date;
  const amountMinor = picked.amount === undefined ? draft.amountMinor : parseAmount(picked.amount, account?.currency ?? draft.currency);
  const amountText = picked.amount ?? (draft.amountMinor === null ? "" : toDecimalString(draft.amountMinor, account?.currency ?? draft.currency));
  const problems = draft.problems.filter((p) => picked.amount === undefined || !p.startsWith("Type an amount"));
  const ready = problems.length === 0 && amountMinor !== null && amountMinor > 0n && account;

  const reset = () => {
    setText("");
    setPicked({});
    setError("");
  };

  const close = () => dialog.current?.close();

  function save(another: boolean) {
    if (!ready || pending) return;
    const id = uuidv7();
    const amount = amountMinor;
    const done = () => {
      reset();
      if (another) box.current?.focus();
      else close();
    };
    const keepForLater = async () => {
      await enqueue(draftToQueued(id, userId, { ...draft, date }, context, toDecimalString(amount, account.currency), picked));
      toast("Saved on this device. It will sync when you are back online.");
      done();
    };
    start(async () => {
      if (!navigator.onLine) return keepForLater();
      // A lost connection keeps the same id, so a save that did arrive is not repeated.
      const result = await quickAdd(
        id,
        {
          kind,
          date,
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
      done();
    });
  }

  return (
    <>
      <Button
        data-tour="add"
        onClick={openQuickAdd}
        size="lg"
        className="fixed right-6 bottom-6 z-20 hidden rounded-full shadow-lg md:inline-flex"
        aria-keyshortcuts="N"
      >
        <Plus aria-hidden /> Quick add <kbd className="border-primary-foreground/40 rounded border px-1.5 text-xs pointer-coarse:hidden">N</kbd>
      </Button>
      {open && (
        <dialog
          ref={dialog}
          onClose={() => {
            reset();
            setOpen(false);
          }}
          aria-labelledby="quick-add-title"
          // A sheet from the bottom on phones, a centred box on wider screens.
          className="bg-card text-foreground m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-xl border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lg backdrop:bg-black/50 md:m-auto md:mt-[8vh] md:w-[32rem] md:rounded-xl"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(false);
            }}
            className="grid gap-4"
          >
            <h2 id="quick-add-title" className="font-display text-h2">
              Quick add
            </h2>
            <Input
              ref={box}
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
              enterKeyHint="done"
            />
            <div id="quick-add-preview" aria-live="polite" className="text-sm">
              {text.trim() === "" ? (
                <p className="text-muted-foreground">Type it in one line, or fill in below. Try “salary +85000 bank” or “5000 bank to cash”.</p>
              ) : (
                <p>
                  <span className="font-medium capitalize">{kind}</span>
                  {" · "}
                  <span className="amount">
                    {amountMinor === null ? "no amount yet" : formatMoney({ minor: amountMinor, currency: account?.currency ?? draft.currency })}
                  </span>
                  {" · "}
                  {date === context.today ? "Today" : formatDate(date)}
                  {kind === "transfer" && ` · ${account?.name} → ${toName}`}
                  {draft.payee && ` · ${draft.payee}`}
                  {draft.tags.map((t) => ` #${t}`)}
                </p>
              )}
            </div>
            <div className="grid gap-1 text-sm">
              <label htmlFor="quick-amount">Amount</label>
              <MoneyInput
                id="quick-amount"
                currency={account?.currency ?? draft.currency}
                value={amountText}
                onChange={(e) => setPicked({ ...picked, amount: e.target.value })}
                placeholder="0.00"
                className="font-display h-14 pl-12 text-2xl md:text-2xl"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {kind !== "transfer" && (
                <>
                  <label className="grid content-start gap-1 text-sm">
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
                  <label className="grid content-start gap-1 text-sm">
                    Account
                    <NativeSelect value={accountId} onChange={(e) => setPicked({ ...picked, accountId: e.target.value })}>
                      {context.accounts.map((a) => (
                        <NativeSelectOption key={a.id} value={a.id}>
                          {a.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                    {text.trim() !== "" && draft.assumed.includes("account") && !picked.accountId && <span className="text-muted-foreground">Guessed. Check it.</span>}
                  </label>
                </>
              )}
              <label className="grid content-start gap-1 text-sm">
                Date
                <Input type="date" value={date} onChange={(e) => setPicked({ ...picked, date: e.target.value })} />
              </label>
            </div>
            {text.trim() !== "" &&
              problems.map((p) => (
                <p key={p} className="text-muted-foreground text-sm">
                  Needed: {p}
                </p>
              ))}
            {error && (
              <p role="alert" className="text-destructive text-sm">
                Error: {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="button" variant="outline" disabled={!ready || pending} onClick={() => save(true)}>
                Save &amp; add another
              </Button>
              <Button type="submit" disabled={!ready} loading={pending}>
                Save
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
