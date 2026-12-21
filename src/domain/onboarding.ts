import { z } from "zod";
import { newAccountSchema, type NewAccount } from "./accounts";
import type { CurrencyCode } from "./money";

export const STEPS = ["welcome", "profile", "preferences", "accounts", "features", "done"] as const;
export type OnboardingStep = (typeof STEPS)[number];
export const stepSchema = z.enum(STEPS);
export const savedStep = (value: string): OnboardingStep => stepSchema.catch("welcome").parse(value);

export const nameSchema = z.string().trim().min(1, "Enter your name").max(60, "Use 60 characters or fewer");
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** The accounts almost everyone has. The aliases are the short names quick add understands. */
export const STARTING_ACCOUNTS = [
  { type: "cash", label: "Cash in hand", alias: "cash" },
  { type: "bank", label: "Bank account", alias: "bank" },
  { type: "savings", label: "Savings", alias: "savings" },
] as const;

/** A blank balance means "I don't have one". Zero is a real balance. */
export function parseStartingAccounts(values: Record<string, string>, currency: CurrencyCode) {
  const accounts: NewAccount[] = [];
  const errors: Record<string, string> = {};
  for (const { type, label, alias } of STARTING_ACCOUNTS) {
    const balance = (values[type] ?? "").trim();
    if (balance === "") continue;
    const parsed = newAccountSchema.safeParse({
      name: (type === "bank" && values.bankName?.trim()) || label,
      type,
      currency,
      openingBalance: balance,
      includeInSafe: type !== "savings",
      aliases: alias,
      creditLimit: "",
      statementDay: "",
      dueDay: "",
    });
    if (parsed.success) accounts.push(parsed.data);
    else for (const issue of parsed.error.issues) errors[issue.path[0] === "name" ? "bankName" : type] = issue.message;
  }
  return { accounts, errors };
}
