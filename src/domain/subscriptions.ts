import { addMonths } from "./recurrence";
import type { Frequency } from "./recurrence";
import { addDays, daysBetween, normalizeName } from "./text";

export type Charge = { date: string; payee: string; amountMinor: bigint; currency: string; accountId: string; categoryId: string | null };
export type Suggestion = Charge & { key: string; frequency: Frequency; nextDate: string; count: number };

const PATTERNS: { frequency: Frequency; min: number; max: number }[] = [
  { frequency: "weekly", min: 6, max: 8 },
  { frequency: "monthly", min: 26, max: 35 },
  { frequency: "yearly", min: 350, max: 380 },
];

const step = (date: string, f: Frequency) => (f === "weekly" ? addDays(date, 7) : addMonths(date, f === "monthly" ? 1 : 12));

/** The same payee at least three times, evenly spaced, with amounts within 10%. */
export function detectSubscriptions(charges: Charge[], today: string): Suggestion[] {
  const groups = new Map<string, Charge[]>();
  for (const c of charges) {
    if (!c.payee) continue;
    const key = `${normalizeName(c.payee)}|${c.currency}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const found: Suggestion[] = [];
  for (const [key, group] of groups) {
    if (group.length < 3) continue;
    const recent = group.sort((a, b) => a.date.localeCompare(b.date)).slice(-6);
    const gaps = recent.slice(1).map((c, i) => daysBetween(recent[i]!.date, c.date));
    const pattern = PATTERNS.find((p) => gaps.every((g) => g >= p.min && g <= p.max));
    if (!pattern) continue;
    const amounts = recent.map((c) => c.amountMinor).sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
    const median = amounts[Math.floor(amounts.length / 2)]!;
    if (amounts.some((a) => (a > median ? a - median : median - a) * 10n > median)) continue;
    const last = recent.at(-1)!;
    // Stopped subscriptions are not worth suggesting.
    if (daysBetween(last.date, today) > pattern.max * 2) continue;
    let nextDate = step(last.date, pattern.frequency);
    while (nextDate < today) nextDate = step(nextDate, pattern.frequency);
    found.push({ ...last, key, frequency: pattern.frequency, nextDate, count: group.length });
  }
  return found.sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}
