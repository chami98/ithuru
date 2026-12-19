"use client";

import Dexie, { type EntityTable } from "dexie";
import type { QuickContext } from "@/domain/quick-add";
import type { TransactionInput } from "@/domain/transaction";

export type Queued = {
  /** Also the transaction's final id, which is what makes retries safe. */
  id: string;
  userId: string;
  input: TransactionInput;
  tokens: string[];
  label: string;
  error?: string;
};

const db = new Dexie("ithuru") as Dexie & { queue: EntityTable<Queued, "id"> };
db.version(1).stores({ queue: "id, userId" });

const changed = () => window.dispatchEvent(new Event("queue-changed"));

export async function enqueue(item: Queued) {
  await db.queue.put(item);
  changed();
}
export const queued = (userId: string) => db.queue.where("userId").equals(userId).toArray();
export async function discard(ids: string[]) {
  await db.queue.bulkDelete(ids);
  changed();
}

let running = false;

/** Sends what is waiting. Safe to call at any time and from several tabs. */
export async function sync(userId: string): Promise<number> {
  if (running || !navigator.onLine) return 0;
  running = true;
  try {
    const waiting = (await queued(userId)).slice(0, 100);
    if (!waiting.length) return 0;
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, items: waiting.map(({ id, input, tokens }) => ({ id, input, tokens })) }),
    });
    if (!response.ok) return 0;
    const { results } = (await response.json()) as { results: { id: string; error?: string }[] };
    const done = results.filter((r) => !r.error).map((r) => r.id);
    for (const r of results) if (r.error) await db.queue.update(r.id, { error: r.error });
    await discard(done);
    return done.length;
  } catch {
    return 0; // Still offline or the server is unreachable; try again later.
  } finally {
    running = false;
  }
}

/** Account and category names, kept so entries can be typed while offline. Cleared on sign-out. */
const CONTEXT_KEY = "ithuru-context";
export type SavedContext = { userId: string; timezone: string; context: QuickContext };
export const saveContext = (value: SavedContext) => localStorage.setItem(CONTEXT_KEY, JSON.stringify(value));
export const clearContext = () => localStorage.removeItem(CONTEXT_KEY);
export function loadContext(): SavedContext | null {
  try {
    return JSON.parse(localStorage.getItem(CONTEXT_KEY) ?? "null");
  } catch {
    return null;
  }
}
