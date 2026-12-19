import { periodDays, periodFor, type BudgetPeriod, type Period } from "./periods";
import { addDays, daysBetween } from "./text";

/** Everything here is already in the base currency. */
export type Item = { label: string; amountMinor: bigint; href: string };

export type ReservedBudget = {
  id: string;
  name: string;
  period: BudgetPeriod;
  amountMinor: bigint;
  startDate: string;
  endDate: string | null;
  categories: ReadonlySet<string>;
  /** Unused money carried into the current period. */
  carriedMinor: bigint;
  spend: { date: string; amountMinor: bigint }[];
  /** Unpaid bills due in the window that fall in this budget: already counted as bills. */
  billsMinor: bigint;
};

export type TodayExpense = { amountMinor: bigint; categoryId: string | null; fromBill: boolean };

export type SafeInput = {
  today: string;
  /** Last day of the window: the day before the next income. */
  windowEnd: string;
  monthStartDay: number;
  money: Item[];
  cards: Item[];
  bills: Item[];
  goalsDue: Item[];
  setAside: Item[];
  budgets: ReservedBudget[];
  /** Today's expenses paid from spendable accounts or cards. */
  todayExpenses: TodayExpense[];
};

const sum = (items: { amountMinor: bigint }[]) => items.reduce((total, i) => total + i.amountMinor, 0n);
const positive = (v: bigint) => (v > 0n ? v : 0n);
const floorDiv = (a: bigint, b: bigint) => (a >= 0n ? a / b : -((-a + b - 1n) / b));

/** What one reserving budget still holds back for the window. */
export function reservedFor(b: ReservedBudget, today: string, windowEnd: string, monthStartDay: number): bigint {
  const options = { monthStartDay, start: b.startDate, end: b.endDate };
  const spentIn = (p: Period) => sum(b.spend.filter((s) => s.date >= p.start && s.date <= p.end));

  if (b.period === "once") {
    const period = periodFor("once", today, options);
    if (today > period.end || period.start > windowEnd) return 0n;
    return positive(b.amountMinor - spentIn(period) - b.billsMinor);
  }

  const current = periodFor(b.period, today, options);
  if (b.period === "yearly") {
    // Only the share that has built up by the end of the window.
    const inYear = windowEnd < current.end ? windowEnd : current.end;
    const accrued = (b.amountMinor * BigInt(daysBetween(current.start, inYear) + 1)) / BigInt(periodDays(current));
    return positive(accrued + b.carriedMinor - spentIn(current) - b.billsMinor);
  }

  let held = positive(b.amountMinor + b.carriedMinor - spentIn(current));
  // Later periods that start inside the window, in proportion to the days that fall in it.
  let next = periodFor(b.period, addDays(current.end, 1), options);
  for (let guard = 0; guard < 60 && next.start <= windowEnd; guard++) {
    const days = daysBetween(next.start, next.end < windowEnd ? next.end : windowEnd) + 1;
    held += positive((b.amountMinor * BigInt(days)) / BigInt(periodDays(next)) - spentIn(next));
    next = periodFor(b.period, addDays(next.end, 1), options);
  }
  return positive(held - b.billsMinor);
}

const contains = (outer: ReadonlySet<string>, inner: ReadonlySet<string>) =>
  outer.size > inner.size && [...inner].every((c) => outer.has(c));

/** Parent and child budgets reserve the larger of the two views, never both. */
function budgetTree(budgets: ReservedBudget[]) {
  const parentOf = new Map<string, string | null>();
  for (const b of budgets) {
    const parent = budgets
      .filter((p) => contains(p.categories, b.categories))
      .sort((x, y) => x.categories.size - y.categories.size)[0];
    parentOf.set(b.id, parent?.id ?? null);
  }
  return { roots: budgets.filter((b) => !parentOf.get(b.id)), children: (id: string) => budgets.filter((b) => parentOf.get(b.id) === id) };
}

/** How much of today's spending was not already set aside in a budget. */
function spentFromFree(input: SafeInput, roots: ReservedBudget[]): bigint {
  const everyday = input.todayExpenses.filter((e) => !e.fromBill);
  const covered = (e: TodayExpense) => roots.some((r) => e.categoryId !== null && r.categories.has(e.categoryId));
  let free = sum(everyday.filter((e) => !covered(e)));
  for (const b of roots) {
    const mine = sum(everyday.filter((e) => e.categoryId !== null && b.categories.has(e.categoryId)));
    if (mine === 0n) continue;
    const period = periodFor(b.period, input.today, { monthStartDay: input.monthStartDay, start: b.startDate, end: b.endDate });
    const total = sum(b.spend.filter((s) => s.date >= period.start && s.date <= input.today));
    const limit = b.amountMinor + b.carriedMinor;
    // The part of today's spending that went past the budget.
    free += positive(total - limit) - positive(total - mine - limit);
  }
  return free;
}

export function safeToSpend(input: SafeInput) {
  const { roots, children } = budgetTree(input.budgets);
  const value = (b: ReservedBudget): { own: bigint; total: bigint } => {
    const own = reservedFor(b, input.today, input.windowEnd, input.monthStartDay);
    const nested = children(b.id).reduce((total, c) => total + value(c).total, 0n);
    return { own, total: own > nested ? own : nested };
  };
  const reserved: Item[] = roots
    .map((b) => ({ label: b.name, amountMinor: value(b).total, href: `/budgets/${b.id}` }))
    .filter((i) => i.amountMinor > 0n);

  const lines = {
    money: sum(input.money),
    cards: sum(input.cards),
    bills: sum(input.bills),
    goalsDue: sum(input.goalsDue),
    setAside: sum(input.setAside),
    reserved: sum(reserved),
  };
  const free = lines.money - lines.cards - lines.bills - lines.goalsDue - lines.setAside - lines.reserved;
  const days = Math.max(1, daysBetween(input.today, input.windowEnd) + 1);
  const spentToday = spentFromFree(input, roots);
  const allowance = floorDiv(free + spentToday, BigInt(days)) - spentToday;

  return {
    freeMinor: free,
    days,
    spentTodayMinor: spentToday,
    /** Never negative; see shortfallMinor and overTodayMinor for why it is zero. */
    todayMinor: free < 0n ? 0n : positive(allowance),
    shortfallMinor: positive(-free),
    overTodayMinor: free >= 0n ? positive(-allowance) : 0n,
    totals: lines,
    reserved,
  };
}
