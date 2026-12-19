import { describe, expect, it } from "vitest";
import { budgetProgress, type Spend } from "@/domain/budgets";
import { goalProgress } from "@/domain/goals";
import { monthPeriod, periodFor } from "@/domain/periods";
import { addMonths, dueDates } from "@/domain/recurrence";

describe("dates", () => {
  it("keeps the anchor day through short months", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(dueDates({ frequency: "monthly", interval: 1, anchorDate: "2027-01-31", endDate: null }, "2027-02-01", "2027-04-30")).toEqual([
      "2027-02-28", "2027-03-31", "2027-04-30",
    ]);
  });
  it("finds dates from an anchor far in the past", () => {
    expect(dueDates({ frequency: "weekly", interval: 2, anchorDate: "2020-01-03", endDate: null }, "2026-12-01", "2026-12-31")).toEqual([
      "2026-12-11", "2026-12-25",
    ]);
  });
  it("follows the payday month and Monday weeks", () => {
    expect(monthPeriod("2026-12-19", 25)).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(monthPeriod("2026-12-25", 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
    expect(periodFor("weekly", "2026-12-19", { monthStartDay: 1, start: "2026-01-01", end: null })).toEqual({ start: "2026-12-14", end: "2026-12-20" });
  });
});

describe("budgets", () => {
  const rule = { period: "monthly" as const, amountMinor: 30000_00n, startDate: "2026-10-01", endDate: null, rollover: true };
  const spend: Spend[] = [
    { date: "2026-10-05", amountMinor: 20000_00n, fromBill: false },
    { date: "2026-11-05", amountMinor: 45000_00n, fromBill: false },
    { date: "2026-12-05", amountMinor: 9000_00n, fromBill: false },
  ];
  it("rolls unused money forward but not overspending", () => {
    // October leaves 10,000; November has 40,000 and spends 45,000.
    expect(budgetProgress(rule, spend, "2026-12-10", 1)).toMatchObject({ carriedMinor: 0n, spentMinor: 9000_00n });
    expect(budgetProgress(rule, spend.slice(0, 1), "2026-11-10", 1).carriedMinor).toBe(10000_00n);
  });
  it("forecasts from the daily pace and bills still due", () => {
    const progress = budgetProgress({ ...rule, rollover: false }, spend, "2026-12-10", 1, 1000_00n);
    expect(progress.forecastMinor).toBe(9000_00n + 1000_00n + 900_00n * 21n);
    expect(progress.state).toBe("ok");
  });
  it("marks 80% and over", () => {
    const at = (amount: bigint) => budgetProgress({ ...rule, rollover: false }, [{ date: "2026-12-01", amountMinor: amount, fromBill: true }], "2026-12-10", 1);
    expect(at(24000_00n).state).toBe("near");
    expect(at(30000_01n).state).toBe("over");
  });
});

describe("goals", () => {
  const goal = { targetMinor: 90000_00n, targetDate: "2027-02-28" };
  it("keeps this month's requirement fixed as money goes in", () => {
    const before = goalProgress(goal, [], "2026-12-19", 1);
    expect(before).toMatchObject({ requiredMonthlyMinor: 30000_00n, stillNeededThisMonthMinor: 30000_00n, projectedDate: null });
    const after = goalProgress(goal, [{ date: "2026-12-19", amountMinor: 30000_00n }], "2026-12-19", 1);
    expect(after).toMatchObject({ requiredMonthlyMinor: 30000_00n, stillNeededThisMonthMinor: 0n, percent: 33 });
    expect(after.projectedDate).toBe("2027-02-17");
  });
  it("averages over at most three months of saving", () => {
    const history = ["2026-06-01", "2026-10-19", "2026-11-19"].map((date) => ({ date, amountMinor: 10000_00n }));
    // Only the last two fall inside 90 days: 20,000 per 90 days for the 60,000 left.
    expect(goalProgress(goal, history, "2026-12-19", 1).projectedDate).toBe("2027-09-15");
  });
});
