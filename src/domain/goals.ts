import { monthPeriod } from "./periods";
import { addDays, daysBetween } from "./text";

export type Contribution = { date: string; amountMinor: bigint };

const monthNumber = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;

export function goalProgress(
  goal: { targetMinor: bigint; targetDate: string | null },
  contributions: Contribution[],
  today: string,
  monthStartDay: number,
) {
  const month = monthPeriod(today, monthStartDay);
  const upTo = contributions.filter((c) => c.date <= today);
  const saved = upTo.reduce((sum, c) => sum + c.amountMinor, 0n);
  const thisMonth = upTo.filter((c) => c.date >= month.start).reduce((sum, c) => sum + c.amountMinor, 0n);
  const remaining = goal.targetMinor > saved ? goal.targetMinor - saved : 0n;

  // Fixed for the whole month: based on what was saved before it started.
  let requiredMonthly: bigint | null = null;
  let stillNeeded = 0n;
  if (goal.targetDate) {
    const months = Math.max(1, monthNumber(goal.targetDate) - monthNumber(month.start) + 1);
    const atStart = goal.targetMinor - (saved - thisMonth);
    requiredMonthly = atStart > 0n ? ceilDiv(atStart, BigInt(months)) : 0n;
    const needed = requiredMonthly - thisMonth;
    stillNeeded = needed < 0n ? 0n : needed > remaining ? remaining : needed;
  }

  // Average over the time actually spent saving: at least a month, at most three.
  const first = upTo.reduce((min, c) => (c.date < min ? c.date : min), today);
  const window = Math.min(90, Math.max(30, daysBetween(first, today) + 1));
  const since = addDays(today, -window);
  const recent = upTo.filter((c) => c.date > since).reduce((sum, c) => sum + c.amountMinor, 0n);
  let projectedDate: string | null = null;
  if (remaining === 0n) projectedDate = today;
  else if (recent > 0n) {
    const days = ceilDiv(remaining * BigInt(window), recent);
    if (days <= 36_500n) projectedDate = addDays(today, Number(days));
  }

  return {
    savedMinor: saved,
    remainingMinor: remaining,
    thisMonthMinor: thisMonth,
    requiredMonthlyMinor: requiredMonthly,
    stillNeededThisMonthMinor: stillNeeded,
    projectedDate,
    percent: goal.targetMinor > 0n ? Number((saved * 100n) / goal.targetMinor) : 0,
  };
}
