"use client";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CURRENCY_CODES } from "@/domain/money";
import type { FormState } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export function SettingsForm({
  action,
  initial,
  timezones,
  submitLabel,
}: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  initial: Record<string, string>;
  timezones: string[];
  submitLabel: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const values = initial;
  const errors = state.errors ?? {};
  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-4">
      <Field label="Main currency" name="baseCurrency">
        <NativeSelect key={values.baseCurrency} id="baseCurrency" name="baseCurrency" defaultValue={values.baseCurrency} className="w-full">
          {CURRENCY_CODES.map((c) => (
            <NativeSelectOption key={c} value={c}>
              {c}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Timezone" name="timezone" error={errors.timezone}>
        <NativeSelect key={values.timezone} id="timezone" name="timezone" defaultValue={values.timezone} className="w-full">
          {timezones.map((t) => (
            <NativeSelectOption key={t} value={t}>
              {t}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label="Budget month starts on day"
        name="monthStartDay"
        hint="Use your payday (1 to 28) so budgets follow your salary."
        error={errors.monthStartDay}
      >
        <Input id="monthStartDay" name="monthStartDay" inputMode="numeric" defaultValue={values.monthStartDay} />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <p role="status" className="text-muted-foreground text-sm">
          {state.message}
        </p>
      </div>
    </form>
  );
}
