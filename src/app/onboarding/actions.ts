"use server";

import { revalidatePath } from "next/cache";
import { nameSchema, parseStartingAccounts, stepSchema } from "@/domain/onboarding";
import type { CurrencyCode } from "@/domain/money";
import { settingsSchema } from "@/domain/settings";
import { fieldErrors, formValues } from "@/lib/forms";
import { requireUser } from "@/server/session";

/** finished: setup was already completed, perhaps in another tab or on another device. */
export type StepResult = { errors?: Record<string, string>; finished?: boolean };

/** Saves one step's answers and remembers where to carry on. Safe to send twice. */
export async function saveOnboarding(next: string, from: string, data: FormData | null): Promise<StepResult> {
  const { repos, settings, today } = await requireUser();
  if (settings.onboardedAt) return { finished: true };
  const step = stepSchema.parse(next);
  const values = data ? formValues(data) : null;

  if (values && from === "profile") {
    const name = nameSchema.safeParse(values.name);
    if (!name.success) return { errors: { name: name.error.issues[0]!.message } };
    await repos.settings.saveName(name.data);
  } else if (values && from === "preferences") {
    const parsed = settingsSchema.safeParse(values);
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    await repos.settings.save(parsed.data);
  } else if (values && from === "accounts") {
    const { accounts, errors } = parseStartingAccounts(values, settings.baseCurrency as CurrencyCode);
    if (Object.keys(errors).length > 0) return { errors };
    await repos.settings.addStartingAccounts(accounts, today);
  }
  await repos.settings.saveStep(step);
  revalidatePath("/onboarding");
  return {};
}

export async function finishOnboarding(): Promise<StepResult> {
  const { repos } = await requireUser();
  await repos.settings.finishOnboarding();
  revalidatePath("/", "layout");
  return { finished: true };
}
