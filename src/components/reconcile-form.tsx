"use client";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export function ReconcileForm({ action, liability }: { action: (s: FormState, d: FormData) => Promise<FormState>; liability: boolean }) {
  const { state, onSubmit, pending } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-2">
      <Field
        label={liability ? "What you actually owe today" : "Actual balance today"}
        name="actual"
        error={state.errors?.actual}
        hint="Any difference is recorded as an adjustment, not as income or spending."
      >
        <Input id="actual" name="actual" inputMode="decimal" required />
      </Field>
      <Button type="submit" variant="outline" className="justify-self-start" disabled={pending}>
        Reconcile
      </Button>
      <p role="status" className="text-sm">
        {state.message}
      </p>
    </form>
  );
}
