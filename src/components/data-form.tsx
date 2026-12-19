"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { FormState } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "amount" | "number" | "date" | "select" | "checkbox" | "choices";
  options?: { value: string; label: string }[];
  /** Comma separated for "choices"; "on" for a ticked checkbox. */
  value?: string;
  hint?: string;
  required?: boolean;
  /** For amounts: the currency, or how to find it from another field. A "currency" field wins over neither. */
  currency?: string;
  currencyFrom?: { field: string; map: Record<string, string> };
  /** Only shown while another field holds one of these values. */
  when?: { field: string; in: string[] };
};

export function DataForm({
  action,
  fields,
  submitLabel,
}: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  fields: FieldSpec[];
  submitLabel: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const errors = state.errors ?? {};
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.value ?? (f.type === "select" ? (f.options?.[0]?.value ?? "") : "")])),
  );

  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-4">
      {fields.map((f) => {
        if (f.when && !f.when.in.includes(values[f.when.field] ?? "")) return null;
        const error = errors[f.name];
        const shared = {
          id: f.name,
          name: f.name,
          "aria-invalid": Boolean(error),
          "aria-describedby": error ? `${f.name}-error` : undefined,
        };
        const set = (v: string) => setValues((all) => ({ ...all, [f.name]: v }));

        if (f.type === "checkbox") {
          return (
            <div key={f.name} className="grid gap-1">
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input {...shared} type="checkbox" className="accent-primary size-5" checked={values[f.name] === "on"} onChange={(e) => set(e.target.checked ? "on" : "")} />
                {f.label}
              </label>
              {f.hint && <p className="text-muted-foreground text-sm">{f.hint}</p>}
            </div>
          );
        }
        if (f.type === "choices") {
          const chosen = (values[f.name] ?? "").split(",").filter(Boolean);
          return (
            <fieldset key={f.name} className="grid gap-1">
              <legend className="mb-1 text-sm font-medium">{f.label}</legend>
              {f.hint && <p className="text-muted-foreground text-sm">{f.hint}</p>}
              <div className="bg-card grid max-h-56 gap-x-3 overflow-y-auto rounded-md border p-2 sm:grid-cols-2" tabIndex={0}>
                {f.options!.map((o) => (
                  <label key={o.value} className="flex min-h-9 items-center gap-2 text-sm pointer-coarse:min-h-10">
                    <input
                      type="checkbox"
                      name={f.name}
                      value={o.value}
                      className="accent-primary size-4"
                      checked={chosen.includes(o.value)}
                      onChange={(e) => set((e.target.checked ? [...chosen, o.value] : chosen.filter((c) => c !== o.value)).join(","))}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              {error && (
                <p className="text-destructive text-sm" role="alert">
                  Error: {error}
                </p>
              )}
            </fieldset>
          );
        }
        return (
          <Field key={f.name} label={f.label} name={f.name} hint={f.hint} error={error}>
            {f.type === "select" ? (
              <NativeSelect {...shared} value={values[f.name]} onChange={(e) => set(e.target.value)}>
                {f.options!.map((o) => (
                  <NativeSelectOption key={o.value} value={o.value}>
                    {o.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            ) : f.type === "amount" ? (
              <MoneyInput
                {...shared}
                currency={f.currency ?? (f.currencyFrom ? f.currencyFrom.map[values[f.currencyFrom.field] ?? ""] : values.currency)}
                required={f.required}
                value={values[f.name]}
                onChange={(e) => set(e.target.value)}
              />
            ) : (
              <Input
                {...shared}
                type={f.type === "date" ? "date" : "text"}
                inputMode={f.type === "number" ? "numeric" : undefined}
                required={f.required}
                value={values[f.name]}
                onChange={(e) => set(e.target.value)}
              />
            )}
          </Field>
        );
      })}
      {errors.form && (
        <p className="text-destructive text-sm" role="alert">
          Error: {errors.form}
        </p>
      )}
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
