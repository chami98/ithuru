"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { v7 as uuidv7 } from "uuid";
import { quickAdd } from "@/app/(app)/transactions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { sortedByLabel } from "@/domain/categories";
import { toDecimalString } from "@/domain/money";
import type { QuickContext } from "@/domain/quick-add";
import { applyRules } from "@/domain/rules";
import { parseSms, splitMessages, type SmsDraft } from "@/domain/sms";
import { memoryTokens } from "@/domain/text";

type Card = {
  id: string;
  message: string;
  reason?: string;
  draft?: SmsDraft;
  accountId: string;
  categoryId: string;
  payee: string;
  amount: string;
  date: string;
  pending: boolean;
  saved?: boolean;
  error?: string;
};

function toCard(message: string, ctx: QuickContext): Card {
  const empty = { id: uuidv7(), message, accountId: "", categoryId: "", payee: "", amount: "", date: ctx.today, pending: false };
  const result = parseSms(message, ctx.today);
  if (!result.ok) return { ...empty, reason: result.reason };
  const { draft } = result;
  const same = ctx.accounts.filter((a) => a.currency === draft.currency);
  // Match the digits in the message against account names and short names.
  const account =
    same.find((a) => draft.digits && [a.name, ...a.aliases].some((n) => n.includes(draft.digits!))) ??
    same.find((a) => a.id === ctx.defaultAccountId) ??
    same[0];
  const rule = applyRules(`${draft.payee} ${message}`, draft.kind, ctx.rules ?? [], ctx.categories);
  const tokens = memoryTokens(draft.payee);
  const learned = ctx.memory
    .filter((m) => tokens.includes(m.token) && ctx.categories.some((c) => c.id === m.categoryId && c.kind === draft.kind))
    .sort((a, b) => b.count - a.count)[0]?.categoryId;
  return {
    ...empty,
    draft,
    accountId: account?.id ?? "",
    categoryId: rule?.categoryId ?? learned ?? "",
    payee: rule?.payee || draft.payee,
    amount: toDecimalString(draft.amountMinor, draft.currency),
    date: draft.date,
  };
}

export function SmsInbox({ context }: { context: QuickContext }) {
  const [text, setText] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [busy, start] = useTransition();
  const patch = (id: string, change: Partial<Card>) => setCards((all) => all.map((c) => (c.id === id ? { ...c, ...change } : c)));

  return (
    <div className="grid gap-5">
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setCards(splitMessages(text).map((m) => toCard(m, context)));
        }}
      >
        <label htmlFor="sms" className="text-sm font-medium">
          Bank message or alert
        </label>
        <textarea
          id="sms"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          required
          placeholder="Paste one or more messages, with a blank line between them"
          className="border-input bg-card focus-visible:ring-ring rounded-md border p-3 text-sm outline-none focus-visible:ring-2"
        />
        <p className="text-muted-foreground text-sm">Messages are read on your device and are not stored.</p>
        <Button type="submit" className="justify-self-start">
          Make drafts
        </Button>
      </form>

      {cards.map((card, i) => (
        <section key={card.id} aria-label={`Draft ${i + 1}`} className="bg-card grid gap-3 rounded-xl border p-4">
          <p className="text-muted-foreground text-sm break-words">{card.message}</p>
          {card.reason ? (
            <p className="text-sm font-medium">
              ⚠ {card.reason}{" "}
              <Link href="/transactions/new" className="text-primary underline underline-offset-4">
                Add it by hand
              </Link>
            </p>
          ) : card.saved ? (
            <p role="status" className="font-medium">
              ✓ Saved
            </p>
          ) : (
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const result = await quickAdd(
                    card.id,
                    {
                      kind: card.draft!.kind,
                      date: card.date,
                      accountId: card.accountId,
                      amount: card.amount,
                      payee: card.payee,
                      status: card.pending ? "pending" : "cleared",
                      splits: [{ categoryId: card.categoryId || null }],
                    },
                    memoryTokens(card.payee),
                    "sms",
                  );
                  patch(card.id, result.error ? { error: result.error } : { saved: true });
                });
              }}
            >
              <p className="text-sm font-medium capitalize sm:col-span-2">
                {card.draft!.kind} in {card.draft!.currency}
                {card.draft!.assumed.includes("direction") && " (guessed, check it)"}
              </p>
              <label className="grid gap-1 text-sm">
                Amount
                <Input inputMode="decimal" value={card.amount} onChange={(e) => patch(card.id, { amount: e.target.value })} required />
              </label>
              <label className="grid gap-1 text-sm">
                Date{card.draft!.assumed.includes("date") && " (not in the message)"}
                <Input type="date" value={card.date} onChange={(e) => patch(card.id, { date: e.target.value })} required />
              </label>
              <label className="grid gap-1 text-sm">
                Account
                <NativeSelect value={card.accountId} onChange={(e) => patch(card.id, { accountId: e.target.value })} required>
                  <NativeSelectOption value="">Choose…</NativeSelectOption>
                  {context.accounts
                    .filter((a) => a.currency === card.draft!.currency)
                    .map((a) => (
                      <NativeSelectOption key={a.id} value={a.id}>
                        {a.name}
                      </NativeSelectOption>
                    ))}
                </NativeSelect>
              </label>
              <label className="grid gap-1 text-sm">
                Category
                <NativeSelect value={card.categoryId} onChange={(e) => patch(card.id, { categoryId: e.target.value })}>
                  <NativeSelectOption value="">Uncategorised</NativeSelectOption>
                  {sortedByLabel(context.categories, card.draft!.kind).map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {c.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <label className="grid gap-1 text-sm sm:col-span-2">
                Payee
                <Input value={card.payee} onChange={(e) => patch(card.id, { payee: e.target.value })} />
              </label>
              <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" className="accent-primary size-5" checked={card.pending} onChange={(e) => patch(card.id, { pending: e.target.checked })} />
                Mark as pending
              </label>
              {card.error && (
                <p role="alert" className="text-destructive text-sm sm:col-span-2">
                  Error: {card.error}
                </p>
              )}
              <Button type="submit" className="justify-self-start" disabled={busy}>
                Save transaction
              </Button>
            </form>
          )}
        </section>
      ))}
    </div>
  );
}
