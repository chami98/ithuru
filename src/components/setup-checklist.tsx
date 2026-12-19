"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/progress-bar";
import { cn } from "@/lib/utils";

export type Step = { title: string; hint: string; href: string; done: boolean };

const EVENT = "setup-dismissed";
const subscribe = (notify: () => void) => {
  window.addEventListener(EVENT, notify);
  return () => window.removeEventListener(EVENT, notify);
};

/** Four steps to a useful figure. Can be put away once all are done (remembered on this device). */
export function SetupChecklist({ steps, userId }: { steps: Step[]; userId: string }) {
  const key = `ithuru-setup-done-${userId}`;
  const done = steps.filter((s) => s.done).length;
  const complete = done === steps.length;
  // Hidden on the server when complete, so a dismissed list never flashes back.
  const dismissed = useSyncExternalStore(subscribe, () => localStorage.getItem(key) === "1", () => complete);
  if (complete && dismissed) return null;

  const dismiss = () => {
    localStorage.setItem(key, "1");
    window.dispatchEvent(new Event(EVENT));
  };
  if (complete) {
    return (
      <section aria-label="Setup" className="bg-card flex items-center justify-between gap-3 rounded-xl border py-2 pr-2 pl-5">
        <p className="text-sm font-medium">✓ You are set up: all {steps.length} steps done.</p>
        <Button variant="ghost" size="lg" onClick={dismiss}>
          Dismiss
        </Button>
      </section>
    );
  }

  return (
    <section aria-labelledby="setup-title" className="bg-card grid gap-3 rounded-xl border p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="setup-title" className="font-display text-h3">
          Set up Ithuru
        </h2>
        <p className="text-muted-foreground amount text-sm">
          {done}/{steps.length}
        </p>
      </div>
      <ProgressBar percent={(done / steps.length) * 100} label={`${done} of ${steps.length} setup steps done`} />
      <ol className="grid gap-1 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.title}>
            <Link href={step.href} className="hover:bg-surface-2 flex min-h-12 items-center gap-3 rounded-md px-2 py-2 transition-colors">
              <span
                aria-hidden
                className={cn("grid size-6 shrink-0 place-items-center rounded-full border", step.done && "bg-primary text-primary-foreground border-primary")}
              >
                {step.done && <Check className="size-4" />}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-sm font-medium", step.done && "text-muted-foreground line-through")}>{step.title}</span>
                <span className="text-muted-foreground block text-sm">{step.hint}</span>
              </span>
              <span className="sr-only">{step.done ? "Done" : "Not done"}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
