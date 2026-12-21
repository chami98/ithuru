"use client";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export function NameForm({ action, name }: { action: (state: FormState, data: FormData) => Promise<FormState>; name: string }) {
  const { state, onSubmit, pending } = useFormAction(action);
  return (
    <form method="post" noValidate onSubmit={onSubmit} className="grid gap-3">
      <Field label="Your name" name="name" error={state.errors?.name}>
        <Input id="name" name="name" autoComplete="name" defaultValue={name} maxLength={60} />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" loading={pending}>
          Save name
        </Button>
        <p role="status" className="text-muted-foreground text-sm">
          {state.message}
        </p>
      </div>
    </form>
  );
}
