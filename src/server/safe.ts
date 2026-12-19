import "server-only";
import { toBase } from "@/domain/currency";
import { formatDate } from "@/domain/dates";
import { carriedInto } from "@/domain/budgets";
import { goalProgress } from "@/domain/goals";
import { periodFor } from "@/domain/periods";
import { addMonths } from "@/domain/recurrence";
import { monthPeriod } from "@/domain/periods";
import { safeToSpend, type Item, type ReservedBudget, type TodayExpense } from "@/domain/safe-to-spend";
import { addDays } from "@/domain/text";
import { requireUser } from "./session";

/** Gathers one person's ledger and plans into the safe-to-spend calculation. */
export async function loadSafeToSpend() {
  const { repos, settings, today } = await requireUser();
  await repos.recurring.refresh(today);
  const base = settings.baseCurrency;
  const [accounts, archived, budgetRows, goals, rates, todays] = await Promise.all([
    repos.accounts.list(today),
    repos.accounts.list(today, { archived: true }),
    repos.budgets.withSpend(),
    repos.goals.list(),
    repos.settings.rates(),
    repos.transactions.list({ from: today, to: today, kind: "expense" }),
  ]);
  const occurrences = await repos.recurring.occurrences(today, addDays(today, 400), { overdue: true });

  const missingRates = new Set<string>();
  const convert = (minor: bigint, currency: string) => {
    const value = toBase(minor, currency, base, rates);
    if (value === null) missingRates.add(currency);
    return value ?? 0n;
  };

  const nextIncome = occurrences.find((o) => o.kind === "income" && o.state === "due" && o.dueDate > today);
  const windowEnd = nextIncome ? addDays(nextIncome.dueDate, -1) : monthPeriod(today, settings.monthStartDay).end;

  const all = [...accounts, ...archived];
  const byId = new Map(all.map((a) => [a.id, a]));
  const isCard = (id: string | null) => byId.get(id ?? "")?.type === "credit_card";
  const spendable = new Set(accounts.filter((a) => a.includeInSafe && a.type !== "credit_card" && a.type !== "loan").map((a) => a.id));

  const money: Item[] = accounts
    .filter((a) => spendable.has(a.id))
    .map((a) => ({ label: a.name, amountMinor: convert(a.balanceMinor, a.currency), href: `/accounts/${a.id}` }));
  const cards: Item[] = accounts
    .filter((a) => a.type === "credit_card" && a.balanceMinor < 0n)
    .map((a) => ({ label: a.name, amountMinor: convert(-a.balanceMinor, a.currency), href: `/accounts/${a.id}` }));

  const due = occurrences.filter((o) => o.state === "due" && o.dueDate <= windowEnd);
  const billsDue = due.filter((o) =>
    o.kind === "expense"
      ? spendable.has(o.accountId) || isCard(o.accountId)
      : // Transfers count only when money leaves what you can spend; card payments are already owed above.
        o.kind === "transfer" && spendable.has(o.accountId) && !spendable.has(o.toAccountId ?? "") && !isCard(o.toAccountId),
  );
  const bills: Item[] = billsDue.map((o) => ({
    label: `${o.name} (${o.dueDate < today ? "overdue since" : "due"} ${formatDate(o.dueDate)})`,
    amountMinor: convert(o.amountMinor, o.currency),
    href: "/bills",
  }));

  const goalsDue: Item[] = [];
  const setAside: Item[] = [];
  for (const goal of goals) {
    const progress = goalProgress(goal, goal.contributions, today, settings.monthStartDay);
    // A standing order into the goal's account is already listed under bills.
    const standing = billsDue
      .filter((o) => o.kind === "transfer" && goal.linkedAccountId !== null && o.toAccountId === goal.linkedAccountId)
      .reduce((sum, o) => sum + o.amountMinor, 0n);
    const needed = progress.stillNeededThisMonthMinor - standing;
    const href = `/goals/${goal.id}`;
    if (needed > 0n) goalsDue.push({ label: goal.name, amountMinor: convert(needed, goal.currency), href });

    // Money set aside that still sits where it could be spent.
    const keptSpendable = goal.linkedAccountId === null || spendable.has(goal.linkedAccountId);
    const held = keptSpendable
      ? goal.contributions.filter((c) => c.date <= today).reduce((sum, c) => sum + c.amountMinor, 0n)
      : 0n;
    if (held > 0n) setAside.push({ label: goal.name, amountMinor: convert(held, goal.currency), href });
  }

  const budgets: ReservedBudget[] = budgetRows
    .filter((b) => b.budget.reservesMoney)
    .map(({ budget, covered, spend }) => {
      const current = periodFor(budget.period, today, {
        monthStartDay: settings.monthStartDay,
        start: budget.startDate,
        end: budget.endDate,
      });
      const billsMinor = billsDue
        .filter((o) => o.kind === "expense" && o.currency === budget.currency && o.categoryId !== null && covered.has(o.categoryId))
        .filter((o) => o.dueDate <= (windowEnd > current.end ? windowEnd : current.end))
        .reduce((sum, o) => sum + o.amountMinor, 0n);
      const inBase = (v: bigint) => convert(v, budget.currency);
      return {
        id: budget.id,
        name: budget.name,
        period: budget.period,
        amountMinor: inBase(budget.amountMinor),
        startDate: budget.startDate,
        endDate: budget.endDate,
        categories: covered,
        carriedMinor: inBase(carriedInto(budget, spend, current, settings.monthStartDay)),
        spend: spend.map((s) => ({ date: s.date, amountMinor: inBase(s.amountMinor) })),
        billsMinor: inBase(billsMinor),
      };
    });

  // Which of today's expenses were paying a bill.
  const paidToday = new Set(await repos.recurring.billTransactionIds(todays.map((t) => t.id)));
  const todayExpenses: TodayExpense[] = todays.flatMap((t) => {
    const line = t.entries[0]!;
    if (!spendable.has(line.accountId) && !isCard(line.accountId)) return [];
    return t.splits.map((s) => ({
      amountMinor: convert(-s.amountMinor, line.currency),
      categoryId: s.categoryId,
      fromBill: paidToday.has(t.id),
    }));
  });

  const result = safeToSpend({
    today,
    windowEnd,
    monthStartDay: settings.monthStartDay,
    money,
    cards,
    bills,
    goalsDue,
    setAside,
    budgets,
    todayExpenses,
  });

  return {
    ...result,
    currency: base,
    today,
    windowEnd,
    nextIncome: nextIncome ? { name: nextIncome.name, date: nextIncome.dueDate } : null,
    items: { money, cards, bills, goalsDue, setAside, reserved: result.reserved },
    missingRates: [...missingRates],
    upcoming: occurrences.filter((o) => o.state === "due" && o.dueDate <= addDays(today, 14)),
    hasAccounts: accounts.length > 0,
    lastMonth: addMonths(monthPeriod(today, settings.monthStartDay).start, -1).slice(0, 7),
  };
}
