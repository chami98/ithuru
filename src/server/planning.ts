import "server-only";
import { budgetProgress } from "@/domain/budgets";
import { requireUser } from "./session";

/** Budgets with progress for the period that contains today. */
export async function budgetOverview() {
  const { repos, settings, today } = await requireUser();
  await repos.recurring.refresh(today);
  const found = await repos.budgets.withSpend();
  const due = await repos.recurring.occurrences(today, `${Number(today.slice(0, 4)) + 1}-12-31`, { overdue: true });

  return found.map(({ budget, covered, spend }) => {
    const first = budgetProgress(budget, spend, today, settings.monthStartDay);
    const billsDue = due
      .filter(
        (o) =>
          o.state === "due" &&
          o.kind === "expense" &&
          o.currency === budget.currency &&
          o.dueDate <= first.period.end &&
          (budget.categoryIds.length === 0 || (o.categoryId !== null && covered.has(o.categoryId))),
      )
      .reduce((sum, o) => sum + o.amountMinor, 0n);
    return { budget, covered, spend, progress: budgetProgress(budget, spend, today, settings.monthStartDay, billsDue) };
  });
}
