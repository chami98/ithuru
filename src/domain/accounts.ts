import { z } from "zod";
import { CURRENCY_CODES, parseAmount } from "./money";

export const ACCOUNT_TYPES = ["cash", "bank", "credit_card", "savings", "loan"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: "Cash",
  bank: "Bank",
  credit_card: "Credit card",
  savings: "Savings",
  loan: "Loan",
};

/** Types where the person enters what they owe, stored as a negative balance. */
export const isLiability = (type: AccountType) => type === "credit_card" || type === "loan";
export const defaultIncludeInSafe = (type: AccountType) => type === "cash" || type === "bank";

const optionalDay = z
  .string()
  .default("")
  .transform((v) => v.trim())
  .transform((v) => (v === "" ? null : Number(v)))
  .pipe(z.number().int().min(1, "Use a day from 1 to 31").max(31, "Use a day from 1 to 31").nullable());

export const accountDetailsSchema = z.object({
  name: z.string().trim().min(1, "Give the account a name").max(60),
  includeInSafe: z.boolean(),
  aliases: z
    .string()
    .max(200)
    .transform((v) => [...new Set(v.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean))]),
  creditLimit: z.string().trim().default(""),
  statementDay: optionalDay,
  dueDay: optionalDay,
});

export const newAccountSchema = accountDetailsSchema
  .extend({
    type: z.enum(ACCOUNT_TYPES),
    currency: z.enum(CURRENCY_CODES),
    openingBalance: z.string().trim(),
  })
  .transform((v, ctx) => {
    let opening = v.openingBalance === "" ? 0n : parseAmount(v.openingBalance, v.currency);
    if (opening === null) {
      ctx.addIssue({ code: "custom", path: ["openingBalance"], message: "Enter an amount like 12500.00" });
      return z.NEVER;
    }
    if (isLiability(v.type)) opening = -opening;
    return { ...v, openingMinor: opening };
  });

export type NewAccount = z.output<typeof newAccountSchema>;
export type AccountDetails = z.output<typeof accountDetailsSchema>;

/** Returns null for blank input and undefined when the text is not an amount. */
export function parseCreditLimit(text: string, currency: string): bigint | null | undefined {
  if (text === "") return null;
  const value = parseAmount(text, currency);
  return value === null || value < 0n ? undefined : value;
}
