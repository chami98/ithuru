"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { BUDGET_PERIODS } from "@/domain/periods";
import { CURRENCY_CODES, parseAmount } from "@/domain/money";
import { FREQUENCIES } from "@/domain/recurrence";
import { InvalidTransactionError } from "@/domain/transaction";
import { fieldErrors, type FormState } from "@/lib/forms";
import { OverlappingBudgetError } from "@/server/repos/budgets";
import { NotFoundError } from "@/server/repos/context";
import { flash } from "@/server/flash";
import { requireUser } from "@/server/session";
import { loadSuggestions } from "@/server/subscriptions";

const refresh = () => revalidatePath("/", "layout");
const name = z.string().trim().min(1, "Give it a name").max(60);
const day = z.iso.date("Choose a date");
const optionalDay = z.union([z.literal(""), day]).default("").transform((v) => v || null);
const optionalId = z.union([z.literal(""), z.uuid()]).default("").transform((v) => v || null);
const flag = z.literal("on").optional().transform(Boolean);

function amount(text: string, currency: string, field: string, { negative = false } = {}) {
  const value = parseAmount(text, currency);
  if (value === null || value === 0n || (!negative && value < 0n)) {
    throw new InvalidTransactionError(field, "Enter an amount, like 5000.00");
  }
  return value;
}

/** Turns expected failures into messages beside the form. */
async function run(work: () => Promise<void>): Promise<FormState | null> {
  try {
    await work();
    return null;
  } catch (e) {
    if (e instanceof z.ZodError) return { errors: fieldErrors(e) };
    if (e instanceof InvalidTransactionError) return { errors: { [e.field]: e.message } };
    if (e instanceof OverlappingBudgetError) return { errors: { categories: e.message } };
    if (e instanceof NotFoundError) return { errors: { form: e.message } };
    throw e;
  }
}

export async function saveBudget(id: string | null, _: FormState, data: FormData): Promise<FormState> {
  const { repos, today } = await requireUser();
  const failed = await run(async () => {
    const v = z
      .object({
        name,
        period: z.enum(BUDGET_PERIODS),
        amount: z.string(),
        currency: z.enum(CURRENCY_CODES),
        startDate: optionalDay,
        endDate: optionalDay,
        rollover: flag,
        reservesMoney: flag,
      })
      .parse(Object.fromEntries(data));
    const startDate = v.startDate ?? today;
    if (v.period === "once" && (!v.endDate || v.endDate < startDate)) {
      throw new InvalidTransactionError("endDate", "Choose an end date on or after the start");
    }
    await repos.budgets.save(id && z.uuid().parse(id), {
      name: v.name,
      period: v.period,
      amountMinor: amount(v.amount, v.currency, "amount"),
      currency: v.currency,
      startDate,
      endDate: v.period === "once" ? v.endDate : null,
      rollover: v.period !== "once" && v.rollover,
      reservesMoney: v.reservesMoney,
      categoryIds: z.array(z.uuid()).parse(data.getAll("categories")),
    });
  });
  if (failed) return failed;
  refresh();
  await flash(id ? "Budget updated" : "Budget created");
  redirect("/budgets");
}

export async function removeBudget(id: string) {
  const { repos } = await requireUser();
  await repos.budgets.remove(z.uuid().parse(id));
  refresh();
  await flash("Budget deleted");
  redirect("/budgets");
}

export async function saveGoal(id: string | null, _: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  let saved = "";
  const failed = await run(async () => {
    const v = z
      .object({ name, target: z.string(), currency: z.enum(CURRENCY_CODES), targetDate: optionalDay, linkedAccountId: optionalId })
      .parse(Object.fromEntries(data));
    saved = await repos.goals.save(id && z.uuid().parse(id), {
      name: v.name,
      currency: v.currency,
      targetMinor: amount(v.target, v.currency, "target"),
      targetDate: v.targetDate,
      linkedAccountId: v.linkedAccountId,
    });
  });
  if (failed) return failed;
  refresh();
  await flash(id ? "Goal updated" : "Goal created");
  redirect(`/goals/${saved}`);
}

export async function contribute(goalId: string, _: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const failed = await run(async () => {
    const v = z.object({ amount: z.string(), date: day, fromAccountId: optionalId }).parse(Object.fromEntries(data));
    const goal = await repos.goals.get(z.uuid().parse(goalId));
    await repos.goals.contribute(goal.id, {
      amountMinor: amount(v.amount, goal.currency, "amount", { negative: true }),
      date: v.date,
      fromAccountId: v.fromAccountId,
    });
  });
  if (failed) return failed;
  refresh();
  return { message: "Added" };
}

export async function removeContribution(id: string) {
  const { repos } = await requireUser();
  await repos.goals.removeContribution(z.uuid().parse(id));
  refresh();
  await flash("Amount removed");
}

export async function removeGoal(id: string) {
  const { repos } = await requireUser();
  await repos.goals.remove(z.uuid().parse(id));
  refresh();
  await flash("Goal deleted");
  redirect("/goals");
}

export async function saveRule(id: string | null, _: FormState, data: FormData): Promise<FormState> {
  const { repos, today } = await requireUser();
  const failed = await run(async () => {
    const v = z
      .object({
        name,
        kind: z.enum(["expense", "income", "transfer"]),
        accountId: z.uuid("Choose an account"),
        toAccountId: optionalId,
        amount: z.string(),
        expenseCategory: optionalId,
        incomeCategory: optionalId,
        frequency: z.enum(FREQUENCIES),
        interval: z.coerce.number().int().min(1, "Use 1 or more").max(52),
        anchorDate: day,
        endDate: optionalDay,
        autoPost: flag,
      })
      .parse(Object.fromEntries(data));
    const account = await repos.accounts.get(v.accountId, today);
    if (v.kind === "transfer") {
      const to = v.toAccountId ? await repos.accounts.get(v.toAccountId, today) : null;
      if (!to || to.id === account.id || to.currency !== account.currency) {
        throw new InvalidTransactionError("toAccountId", `Choose a different ${account.currency} account`);
      }
    }
    await repos.recurring.save(
      id && z.uuid().parse(id),
      {
        name: v.name,
        kind: v.kind,
        accountId: v.accountId,
        toAccountId: v.kind === "transfer" ? v.toAccountId : null,
        amountMinor: amount(v.amount, account.currency, "amount"),
        categoryId: v.kind === "expense" ? v.expenseCategory : v.kind === "income" ? v.incomeCategory : null,
        frequency: v.frequency,
        interval: v.interval,
        anchorDate: v.anchorDate,
        endDate: v.endDate,
        autoPost: v.autoPost,
      },
      today,
    );
  });
  if (failed) return failed;
  refresh();
  await flash(id ? "Recurring item updated" : "Recurring item added");
  redirect("/bills");
}

export async function removeRule(id: string) {
  const { repos } = await requireUser();
  await repos.recurring.remove(z.uuid().parse(id));
  refresh();
  await flash("Recurring item deleted");
  redirect("/bills");
}

export async function payBill(occurrenceId: string) {
  const { repos, today } = await requireUser();
  await repos.recurring.pay(z.uuid().parse(occurrenceId), today);
  refresh();
  await flash("Recorded");
}

export async function skipBill(occurrenceId: string, skipped: boolean) {
  const { repos } = await requireUser();
  await repos.recurring.setSkipped(z.uuid().parse(occurrenceId), skipped);
  refresh();
  await flash(skipped ? "Skipped" : "Restored");
}

export async function acceptSuggestion(key: string) {
  const { repos, today } = await requireUser();
  const found = (await loadSuggestions()).find((s) => s.key === key);
  if (!found) return;
  await repos.recurring.save(
    null,
    {
      name: found.payee,
      kind: "expense",
      accountId: found.accountId,
      toAccountId: null,
      amountMinor: found.amountMinor,
      categoryId: found.categoryId,
      frequency: found.frequency,
      interval: 1,
      anchorDate: found.nextDate,
      endDate: null,
      autoPost: false,
    },
    today,
  );
  refresh();
}

export async function dismissSuggestion(key: string) {
  const { repos } = await requireUser();
  await repos.recurring.dismiss(z.string().max(200).parse(key));
  refresh();
}
