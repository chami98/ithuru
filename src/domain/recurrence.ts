import { addDays, daysBetween } from "./text";

export const FREQUENCIES = ["weekly", "monthly", "yearly"] as const;
export type Frequency = (typeof FREQUENCIES)[number];
export type Schedule = { frequency: Frequency; interval: number; anchorDate: string; endDate: string | null };

/** Adds months from a fixed anchor, so the 31st becomes 28 Feb and then 31 Mar again. */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/** Due dates from the anchor that fall within [from, to]. */
export function dueDates(s: Schedule, from: string, to: string): string[] {
  const end = s.endDate && s.endDate < to ? s.endDate : to;
  const dates: string[] = [];
  const step = Math.max(1, s.interval);
  // Jump close to `from` rather than walking from a long-past anchor.
  const approximate = s.frequency === "weekly" ? 7 * step : s.frequency === "monthly" ? 31 * step : 366 * step;
  let n = Math.max(0, Math.floor(daysBetween(s.anchorDate, from) / approximate) - 1);
  for (let guard = 0; guard < 2000; guard++, n++) {
    const date =
      s.frequency === "weekly" ? addDays(s.anchorDate, 7 * step * n) : addMonths(s.anchorDate, (s.frequency === "yearly" ? 12 : 1) * step * n);
    if (date > end) break;
    if (date >= from) dates.push(date);
  }
  return dates;
}
