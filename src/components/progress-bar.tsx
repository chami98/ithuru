import { cn } from "@/lib/utils";

/** The label carries the meaning; the colour only echoes it. */
export function ProgressBar({ percent, label, marker, warn }: { percent: number; label: string; marker?: number; warn?: boolean }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.max(0, percent))}
      className="bg-secondary relative h-3 overflow-hidden rounded-full"
    >
      <div
        className={cn("h-full rounded-full", warn ? "bg-destructive" : "bg-primary")}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
      {marker !== undefined && <div aria-hidden className="bg-foreground absolute inset-y-0 w-0.5" style={{ left: `${marker}%` }} />}
    </div>
  );
}
