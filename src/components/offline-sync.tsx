"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { QuickContext } from "@/domain/quick-add";
import { discard, queued, saveContext, sync, type Queued } from "@/lib/offline-queue";

/** Sends queued entries when possible and shows what is still waiting. */
export function OfflineSync({ userId, timezone, context }: { userId: string; timezone: string; context: QuickContext }) {
  const router = useRouter();
  const [waiting, setWaiting] = useState<Queued[]>([]);

  useEffect(() => {
    saveContext({ userId, timezone, context });
  }, [userId, timezone, context]);

  useEffect(() => {
    const show = () => queued(userId).then(setWaiting);
    const run = async () => {
      const sent = await sync(userId);
      if (sent) {
        toast(`${sent} offline ${sent === 1 ? "entry" : "entries"} saved`);
        router.refresh();
      }
      await show();
    };
    void run();
    window.addEventListener("online", run);
    window.addEventListener("queue-changed", show);
    const timer = setInterval(run, 30_000);
    return () => {
      window.removeEventListener("online", run);
      window.removeEventListener("queue-changed", show);
      clearInterval(timer);
    };
  }, [userId, router]);

  if (!waiting.length) return null;
  return (
    <section aria-label="Waiting to sync" className="bg-card mb-4 grid gap-2 rounded-xl border p-3 text-sm">
      <p className="font-medium" role="status">
        ⟳ {waiting.length} waiting to sync
      </p>
      <ul className="grid gap-1">
        {waiting.map((w) => (
          <li key={w.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {w.label}
              {w.error && <span className="text-destructive"> · Failed: {w.error}</span>}
            </span>
            {w.error && (
              <Button variant="ghost" size="sm" onClick={() => discard([w.id])}>
                Discard
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
