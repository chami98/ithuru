import { periodDays, periodFor, type BudgetPeriod, type Period } from "./periods";
import { addDays, daysBetween } from "./text";

export type BudgetRule = {
  period: BudgetPeriod;
  amountMinor: bigint;
  startDate: string;
  endDate: string | null;
  rollover: boolean;
};
export type Spend = { date: string; amountMinor: bigint; fromBill: boolean };

export const sumBetween = (spend: Spend[], from: string, to: string) =>
  spend.reduce((sum, s) => (s.date >= from && s.date <= to ? sum + s.amountMinor : sum), 0n);

/** Unused money from earlier periods. Overspending is not carried. */
export function carriedInto(rule: BudgetRule, spend: Spend[], current: Period, monthStartDay: number): bigint {
  if (!rule.rollover || rule.period === "once") return 0n;
  const options = { monthStartDay, start: rule.startDate, end: rule.endDate };
  let period = periodFor(rule.period, rule.startDate, options);
  let carry = 0n;
  for (let guard = 0; guard < 600 && period.start < current.start; guard++) {
    const left = rule.amountMinor + carry - sumBetween(spend, period.start, period.end);
    carry = left > 0n ? left : 0n;
    period = periodFor(rule.period, addDays(period.end, 1), options);
  }
  return carry;
}

export type Progress = {
  period: Period;
  allocationMinor: bigint;
  carriedMinor: bigint;
  spentMinor: bigint;
  leftMinor: bigint;
  /** Whole percent of the allocation used. */
  percent: number;
  /** Whole percent of the period that has passed, counting today. */
  elapsedPercent: number;
  forecastMinor: bigint;
  state: "over" | "near" | "fast" | "ok";
};

export function budgetProgress(
  rule: BudgetRule,
  spend: Spend[],
  today: string,
  monthStartDay: number,
  billsStillDueMinor = 0n,
): Progress {
  const options = { monthStartDay, start: rule.startDate, end: rule.endDate };
  const period = periodFor(rule.period, today, options);
  const carried = carriedInto(rule, spend, period, monthStartDay);
  const allocation = rule.amountMinor + carried;
  const spent = sumBetween(spend, period.start, period.end);
  const total = periodDays(period);
  const elapsed = Math.min(total, Math.max(0, daysBetween(period.start, today) + 1));

  // Bills arrive on their own dates, so only day-to-day spending is projected.
  const everyday = (from: string, to: string) =>
    sumBetween(spend.filter((s) => !s.fromBill), from, to);
  let daily = elapsed > 0 ? everyday(period.start, today) / BigInt(elapsed) : 0n;
  if (elapsed < 7 && rule.period !== "once") {
    // Early on, one large purchase would swing the forecast, so lean on the previous period.
    const previous = periodFor(rule.period, addDays(period.start, -1), options);
    if (previous.start >= periodFor(rule.period, rule.startDate, options).start) {
      const before = everyday(previous.start, previous.end) / BigInt(periodDays(previous));
      daily = (daily * BigInt(elapsed) + before * BigInt(7 - elapsed)) / 7n;
    }
  }
  const forecast = spent + billsStillDueMinor + daily * BigInt(total - elapsed);
  const percent = allocation > 0n ? Number((spent * 100n) / allocation) : spent > 0n ? 101 : 0;
  const elapsedPercent = Math.floor((elapsed * 100) / total);

  return {
    period,
    allocationMinor: allocation,
    carriedMinor: carried,
    spentMinor: spent,
    leftMinor: allocation - spent,
    percent,
    elapsedPercent,
    forecastMinor: forecast,
    state: spent > allocation ? "over" : percent >= 80 ? "near" : forecast > allocation ? "fast" : "ok",
  };
}

export const ALERT_THRESHOLDS = [80, 100] as const;
export const crossedThresholds = (percent: number) => ALERT_THRESHOLDS.filter((t) => percent >= t);
