"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountDetailsSchema, newAccountSchema } from "@/domain/accounts";
import { formValues, fieldErrors, type FormState } from "@/lib/forms";
import { InvalidCreditLimitError } from "@/server/repos/accounts";
import { flash } from "@/server/flash";
import { requireUser } from "@/server/session";

const input = (values: Record<string, string>) => ({ ...values, includeInSafe: values.includeInSafe === "on" });

export async function createAccount(_: FormState, data: FormData): Promise<FormState> {
  const { repos, today } = await requireUser();
  const values = formValues(data);
  const parsed = newAccountSchema.safeParse(input(values));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  let id: string;
  try {
    id = await repos.accounts.create(parsed.data, today);
  } catch (e) {
    if (e instanceof InvalidCreditLimitError) return { errors: { creditLimit: e.message } };
    throw e;
  }
  revalidatePath("/", "layout");
  await flash("Account added");
  redirect(`/accounts/${id}`);
}

export async function updateAccount(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const values = formValues(data);
  const parsed = accountDetailsSchema.safeParse(input(values));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  try {
    await repos.accounts.update(id, parsed.data);
  } catch (e) {
    if (e instanceof InvalidCreditLimitError) return { errors: { creditLimit: e.message } };
    throw e;
  }
  revalidatePath("/", "layout");
  return { message: "Saved" };
}

export async function setArchived(id: string, archived: boolean) {
  const { repos } = await requireUser();
  await repos.accounts.setArchived(id, archived);
  revalidatePath("/", "layout");
  await flash(archived ? "Account archived" : "Account restored");
}
