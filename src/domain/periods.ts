import { addMonths } from "./recurrence";
import { addDays, daysBetween } from "./text";

export const BUDGET_PERIODS = ["weekly", "monthly", "yearly", "once"] as const;
export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];
export type Period = { start: string; end: string };

/** The budget month containing `date`, given the day it starts on (1 to 28). */
export function monthPeriod(date: string, startDay: number): Period {
  const anchor = `${date.slice(0, 7)}-${String(startDay).padStart(2, "0")}`;
  const start = date >= anchor ? anchor : addMonths(anchor, -1);
  return { start, end: addDays(addMonths(start, 1), -1) };
}

export function periodFor(
  kind: BudgetPeriod,
  date: string,
  options: { monthStartDay: number; start: string; end: string | null },
): Period {
  if (kind === "monthly") return monthPeriod(date, options.monthStartDay);
  if (kind === "weekly") {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const start = addDays(date, -((weekday + 6) % 7));
    return { start, end: addDays(start, 6) };
  }
  if (kind === "yearly") return { start: `${date.slice(0, 4)}-01-01`, end: `${date.slice(0, 4)}-12-31` };
  return { start: options.start, end: options.end ?? options.start };
}

export const periodDays = (p: Period) => daysBetween(p.start, p.end) + 1;
