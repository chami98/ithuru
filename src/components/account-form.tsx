"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_LABELS,
  defaultIncludeInSafe,
  isLiability,
  type AccountType,
} from "@/domain/accounts";
import { CURRENCY_CODES } from "@/domain/money";
import type { FormState } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export function AccountForm({
  action,
  initial,
  editing = false,
  submitLabel,
}: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  initial: Record<string, string>;
  editing?: boolean;
  submitLabel: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const values = initial;
  const errors = state.errors ?? {};
  const [type, setType] = useState<AccountType>((initial.type as AccountType) ?? "bank");
  const [include, setInclude] = useState(initial.includeInSafe ? initial.includeInSafe === "on" : defaultIncludeInSafe(type));

  const [currency, setCurrency] = useState(values.currency ?? "LKR");
  const money = (name: string, placeholder?: string) => (
    <MoneyInput
      id={name}
      name={name}
      currency={currency}
      placeholder={placeholder}
      defaultValue={values[name] ?? ""}
      aria-invalid={Boolean(errors[name])}
      aria-describedby={errors[name] ? `${name}-error` : undefined}
    />
  );
  const text = (name: string, extra?: React.ComponentProps<typeof Input>) => (
    <Input
      id={name}
      name={name}
      defaultValue={values[name] ?? ""}
      aria-invalid={Boolean(errors[name])}
      aria-describedby={errors[name] ? `${name}-error` : undefined}
      {...extra}
    />
  );

  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-4">
      <Field label="Name" name="name" error={errors.name}>
        {text("name", { required: true, maxLength: 60, placeholder: "Everyday wallet" })}
      </Field>

      {!editing && (
        <>
          <Field label="Type" name="type">
            <NativeSelect
              id="type"
              name="type"
              value={type}
              onChange={(e) => {
                const next = e.target.value as AccountType;
                setType(next);
                setInclude(defaultIncludeInSafe(next));
              }}
              className="w-full"
            >
              {ACCOUNT_TYPES.map((t) => (
                <NativeSelectOption key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Currency" name="currency">
            <NativeSelect key={values.currency} id="currency" name="currency" defaultValue={values.currency} className="w-full" onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCY_CODES.map((c) => (
                <NativeSelectOption key={c} value={c}>
                  {c}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field
            label={isLiability(type) ? "Amount you owe now" : "Balance now"}
            name="openingBalance"
            error={errors.openingBalance}
          >
            {money("openingBalance", "0.00")}
          </Field>
        </>
      )}

      {type === "credit_card" && (
        <>
          <Field label="Credit limit (optional)" name="creditLimit" error={errors.creditLimit}>
            {money("creditLimit")}
          </Field>
          <Field label="Statement day (optional)" name="statementDay" error={errors.statementDay}>
            {text("statementDay", { inputMode: "numeric" })}
          </Field>
        </>
      )}
      {(type === "credit_card" || type === "loan") && (
        <Field label="Payment due day (optional)" name="dueDay" error={errors.dueDay}>
          {text("dueDay", { inputMode: "numeric" })}
        </Field>
      )}

      <Field label="Short names for quick add (optional)" name="aliases" hint="Separate with commas, e.g. cash, wallet">
        {text("aliases")}
      </Field>

      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="includeInSafe"
          checked={include}
          onChange={(e) => setInclude(e.target.checked)}
          className="accent-primary size-5"
        />
        Include in safe-to-spend
      </label>

      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" loading={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <p role="status" className="text-muted-foreground text-sm">
          {state.message}
        </p>
      </div>
    </form>
  );
}
