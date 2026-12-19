import { toBase, type Rates } from "./currency";
import { monthPeriod, type Period } from "./periods";
import { addMonths } from "./recurrence";
import { addDays } from "./text";

export type Line = {
  transactionId: string;
  date: string;
  kind: "expense" | "income";
  categoryId: string | null;
  payee: string;
  /** Positive for both kinds. */
  amountMinor: bigint;
  currency: string;
};
export type Movement = { date: string; amountMinor: bigint; currency: string; accountId: string };

/** The last `count` budget months, oldest first, ending with the one containing `today`. */
export function recentMonths(today: string, startDay: number, count: number): Period[] {
  const current = monthPeriod(today, startDay).start;
  return Array.from({ length: count }, (_, i) => monthPeriod(addMonths(current, i - count + 1), startDay));
}

/** Named after the month most of its days are in: 25 Nov to 24 Dec is "Dec". */
export const monthLabel = (p: Period) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${addDays(p.start, 15)}T00:00:00Z`),
  );

export function inBase<T extends { amountMinor: bigint; currency: string }>(rows: T[], base: string, rates: Rates) {
  const missing = new Set<string>();
  const converted = rows.flatMap((row) => {
    const amountMinor = toBase(row.amountMinor, row.currency, base, rates);
    if (amountMinor === null) {
      missing.add(row.currency);
      return [];
    }
    return [{ ...row, amountMinor, currency: base }];
  });
  return { rows: converted, missing: [...missing] };
}

export const total = (rows: { amountMinor: bigint }[]) => rows.reduce((sum, r) => sum + r.amountMinor, 0n);
export const within = <T extends { date: string }>(rows: T[], p: Period) => rows.filter((r) => r.date >= p.start && r.date <= p.end);

export function byCategory(lines: Line[], topLevel: (id: string | null) => string | null) {
  const totals = new Map<string | null, { amountMinor: bigint; count: number }>();
  for (const line of lines) {
    const key = topLevel(line.categoryId);
    const found = totals.get(key) ?? { amountMinor: 0n, count: 0 };
    totals.set(key, { amountMinor: found.amountMinor + line.amountMinor, count: found.count + 1 });
  }
  return [...totals]
    .map(([categoryId, v]) => ({ categoryId, ...v }))
    .sort((a, b) => (b.amountMinor > a.amountMinor ? 1 : b.amountMinor < a.amountMinor ? -1 : 0));
}
