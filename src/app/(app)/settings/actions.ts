"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseRate } from "@/domain/currency";
import { nameSchema } from "@/domain/onboarding";
import { CURRENCY_CODES } from "@/domain/money";
import { settingsSchema } from "@/domain/settings";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { endSession, requireUser } from "@/server/session";
import { deleteFirebaseUser, verifyIdToken } from "@/server/firebase";

export async function saveSettings(_: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const values = formValues(data);
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  await repos.settings.save(parsed.data);
  revalidatePath("/", "layout");
  return { message: "Saved" };
}

export async function saveName(_: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const parsed = nameSchema.safeParse(data.get("name"));
  if (!parsed.success) return { errors: { name: parsed.error.issues[0]!.message } };
  await repos.settings.saveName(parsed.data);
  revalidatePath("/", "layout");
  return { message: "Saved" };
}

export async function restartTour() {
  const { repos } = await requireUser();
  await repos.settings.setTourPending(true);
  revalidatePath("/", "layout");
  redirect("/");
}

export async function endTour() {
  const { repos } = await requireUser();
  await repos.settings.setTourPending(false);
  revalidatePath("/");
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

export async function deleteAccount(confirm: string, idToken: string): Promise<{ error?: string }> {
  const { user, repos } = await requireUser();
  if (confirm.trim().toLowerCase() !== user.email.toLowerCase()) return { error: "Type your email address exactly to confirm" };
  const identity = await verifyIdToken(z.string().max(5000).parse(idToken));
  if (!identity || identity.uid !== user.firebaseUid) return { error: "Sign in as this account to confirm" };
  await repos.data.deleteEverything();
  await deleteFirebaseUser(idToken);
  await endSession();
  return {};
}
