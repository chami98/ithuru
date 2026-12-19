"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseRate } from "@/domain/currency";
import { CURRENCY_CODES } from "@/domain/money";
import { settingsSchema } from "@/domain/settings";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireUser } from "@/server/session";
import { storage } from "@/server/storage";

export async function saveSettings(_: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const values = formValues(data);
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  await repos.settings.save(parsed.data);
  revalidatePath("/", "layout");
  return { message: "Saved" };
}

export async function completeWelcome(state: FormState, data: FormData): Promise<FormState> {
  const result = await saveSettings(state, data);
  if (result.errors) return result;
  const { repos } = await requireUser();
  await repos.settings.finishOnboarding();
  redirect("/");
}

export async function saveRate(_: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const currency = z.enum(CURRENCY_CODES).safeParse(data.get("currency"));
  if (!currency.success) return { errors: { currency: "Choose a currency" } };
  const text = String(data.get("rate") ?? "").trim();
  const rate = text === "" ? null : parseRate(text);
  if (text !== "" && rate === null) return { errors: { rate: "Enter a number such as 298.75" } };
  await repos.settings.saveRate(currency.data, rate);
  revalidatePath("/", "layout");
  return { message: rate === null ? "Removed" : "Saved" };
}

export async function deleteAccount(_: FormState, data: FormData): Promise<FormState> {
  const { user, repos } = await requireUser();
  if (String(data.get("confirm") ?? "").trim().toLowerCase() !== user.email.toLowerCase()) {
    return { errors: { confirm: "Type your email address exactly to confirm" } };
  }
  await repos.data.deleteEverything();
  await storage.removeUser(user.id);
  // The sign-in is gone with the data, so clear its cookies too.
  const jar = await cookies();
  for (const cookie of jar.getAll()) if (cookie.name.includes("better-auth")) jar.delete(cookie.name);
  redirect("/sign-up");
}
