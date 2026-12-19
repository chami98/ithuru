"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { settingsSchema } from "@/domain/settings";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireUser } from "@/server/session";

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
