"use client";

import { MoneyInput } from "@/components/money-input";
import { useState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { FormState } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export type FormOptions = {
  accounts: { id: string; name: string; currency: string }[];
  categories: { expense: { id: string; label: string }[]; income: { id: string; label: string }[] };
  payees: string[];
};
export type TransactionValues = {
  kind: "expense" | "income" | "transfer";
  date: string;
  accountId: string;
  toAccountId: string;
  amount: string;
  toAmount: string;
  payee: string;
  note: string;
  status: string;
  tags: string;
  splits: { categoryId: string; amount: string }[];
};

export function TransactionForm({
  action,
  options,
  initial,
  clientId,
  submitLabel,
}: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  options: FormOptions;
  initial: TransactionValues;
  clientId?: string;
  submitLabel: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const errors = state.errors ?? {};
  const [kind, setKind] = useState(initial.kind);
  const [accountId, setAccountId] = useState(initial.accountId);
  const [toAccountId, setToAccountId] = useState(initial.toAccountId);
  const [splits, setSplits] = useState(() =>
    (initial.splits.length ? initial.splits : [{ categoryId: "", amount: "" }]).map((s, i) => ({ ...s, key: i })),
  );
  const [nextKey, setNextKey] = useState(splits.length);

  const currency = (id: string) => options.accounts.find((a) => a.id === id)?.currency;
  const crossCurrency = kind === "transfer" && toAccountId !== "" && currency(accountId) !== currency(toAccountId);

  const accountSelect = (name: string, value: string, set: (v: string) => void) => (
    <NativeSelect id={name} name={name} value={value} onChange={(e) => set(e.target.value)} aria-invalid={Boolean(errors[name])}>
      <NativeSelectOption value="">Choose…</NativeSelectOption>
      {options.accounts.map((a) => (
        <NativeSelectOption key={a.id} value={a.id}>
          {a.name} ({a.currency})
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );

  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-4">
      {clientId && <input type="hidden" name="clientId" value={clientId} />}
      <fieldset className="flex gap-2">
        <legend className="sr-only">Type</legend>
        {(["expense", "income", "transfer"] as const).map((k) => (
          <label
            key={k}
            className="has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-ring bg-card flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-md border text-sm font-medium capitalize has-focus-visible:ring-2"
          >
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {k}
          </label>
        ))}
      </fieldset>

      <Field label="Amount" name="amount" error={errors.amount}>
        <MoneyInput id="amount" name="amount" currency={currency(accountId) ?? "LKR"} defaultValue={initial.amount} required className="h-12 text-lg" />
      </Field>
      <Field label={kind === "transfer" ? "From account" : "Account"} name="accountId" error={errors.accountId}>
        {accountSelect("accountId", accountId, setAccountId)}
      </Field>
      {kind === "transfer" && (
        <Field label="To account" name="toAccountId" error={errors.toAccountId}>
          {accountSelect("toAccountId", toAccountId, setToAccountId)}
        </Field>
      )}
      {crossCurrency && (
        <Field label={`Amount received (${currency(toAccountId)})`} name="toAmount" error={errors.toAmount}>
          <MoneyInput id="toAmount" name="toAmount" currency={currency(toAccountId)} defaultValue={initial.toAmount} />
        </Field>
      )}
      <Field label="Date" name="date" error={errors.date}>
        <Input id="date" name="date" type="date" defaultValue={initial.date} required />
      </Field>

      {kind !== "transfer" && (
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Category</legend>
          {splits.map((split, i) => (
            <div key={`${kind}-${split.key}`} className="flex gap-2">
              <div className="flex-1">
                <NativeSelect
                  name="splitCategory"
                  aria-label={splits.length > 1 ? `Category for part ${i + 1}` : "Category"}
                  defaultValue={split.categoryId}
                >
                  <NativeSelectOption value="">Uncategorised</NativeSelectOption>
                  {options.categories[kind].map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {c.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              {splits.length > 1 && (
                <>
                  <Input
                    name="splitAmount"
                    aria-label={`Amount for part ${i + 1}`}
                    inputMode="decimal"
                    defaultValue={split.amount}
                    className="w-28"
                  />
                  <Button type="button" variant="ghost" onClick={() => setSplits(splits.filter((s) => s.key !== split.key))}>
                    Remove
                  </Button>
                </>
              )}
            </div>
          ))}
          {errors.splits && (
            <p className="text-destructive text-sm" role="alert">
              Error: {errors.splits}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              setSplits([...splits, { categoryId: "", amount: "", key: nextKey }]);
              setNextKey(nextKey + 1);
            }}
          >
            Split across categories
          </Button>
        </fieldset>
      )}

      <Field label="Payee (optional)" name="payee">
        <Input id="payee" name="payee" list="payees" defaultValue={initial.payee} maxLength={120} />
        <datalist id="payees">
          {options.payees.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </Field>
      <Field label="Note (optional)" name="note">
        <Input id="note" name="note" defaultValue={initial.note} maxLength={500} />
      </Field>
      <Field label="Tags (optional)" name="tags" hint="Separate with commas">
        <Input id="tags" name="tags" defaultValue={initial.tags} />
      </Field>
      <Field label="Status" name="status">
        <NativeSelect id="status" name="status" defaultValue={initial.status}>
          <NativeSelectOption value="cleared">Cleared</NativeSelectOption>
          <NativeSelectOption value="pending">Pending</NativeSelectOption>
          <NativeSelectOption value="reconciled">Reconciled</NativeSelectOption>
        </NativeSelect>
      </Field>
      <Field label="Receipt photo or PDF (optional)" name="receipt" error={errors.receipt} hint="Up to 4 MB">
        <Input id="receipt" name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
      </Field>
      {errors.form && (
        <p className="text-destructive text-sm" role="alert">
          Error: {errors.form}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
