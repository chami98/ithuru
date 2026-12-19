import { cloneElement, isValidElement } from "react";
import { Label } from "@/components/ui/label";

export function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      {isValidElement<Record<string, unknown>>(children)
        ? cloneElement(children, { "aria-describedby": describedBy, "aria-invalid": Boolean(error) })
        : children}
      {hint && !error && (
        <p id={`${name}-hint`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="text-destructive text-sm" role="alert">
          Error: {error}
        </p>
      )}
    </div>
  );
}
