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
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      {children}
      {hint && !error && <p className="text-muted-foreground text-sm">{hint}</p>}
      {error && (
        <p id={`${name}-error`} className="text-destructive text-sm" role="alert">
          Error: {error}
        </p>
      )}
    </div>
  );
}
