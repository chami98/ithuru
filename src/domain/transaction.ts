import { z } from "zod";
import { parseAmount } from "./money";

export const TX_KINDS = ["expense", "income", "transfer"] as const;
export const TX_STATUSES = ["pending", "cleared", "reconciled"] as const;

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
  .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), "Choose a real date");

export const transactionSchema = z.object({
  kind: z.enum(TX_KINDS),
  date: calendarDate,
  accountId: z.uuid("Choose an account"),
  toAccountId: z.uuid().nullable().default(null),
  amount: z.string().trim().min(1, "Enter an amount"),
  /** Amount received, only for transfers between currencies. */
  toAmount: z.string().trim().default(""),
  payee: z.string().trim().max(120).default(""),
  note: z.string().trim().max(500).default(""),
  status: z.enum(TX_STATUSES).default("cleared"),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  /** One row means a single category and its amount is ignored. */
  splits: z
    .array(z.object({ categoryId: z.uuid().nullable(), amount: z.string().trim().default("") }))
    .max(20)
    .default([]),
});
export type TransactionInput = z.input<typeof transactionSchema>;
export type ParsedTransaction = z.output<typeof transactionSchema>;

export class InvalidTransactionError extends Error {
  constructor(
    public field: string,
    message: string,
  ) {
    super(message);
  }
}

function positive(text: string, currency: string, field: string): bigint {
  const value = parseAmount(text, currency);
  if (value === null || value <= 0n) throw new InvalidTransactionError(field, "Enter an amount above zero, like 450.00");
  return value;
}

export type Lines = {
  entries: { accountId: string; currency: string; amountMinor: bigint }[];
  splits: { categoryId: string | null; amountMinor: bigint }[];
};

/** Turns what was typed into signed ledger lines. */
export function toLines(input: ParsedTransaction, currencyOf: (accountId: string) => string): Lines {
  const currency = currencyOf(input.accountId);
  const amount = positive(input.amount, currency, "amount");

  if (input.kind === "transfer") {
    if (!input.toAccountId || input.toAccountId === input.accountId) {
      throw new InvalidTransactionError("toAccountId", "Choose a different account to move money to");
    }
    const toCurrency = currencyOf(input.toAccountId);
    const received = toCurrency === currency ? amount : positive(input.toAmount, toCurrency, "toAmount");
    return {
      entries: [
        { accountId: input.accountId, currency, amountMinor: -amount },
        { accountId: input.toAccountId, currency: toCurrency, amountMinor: received },
      ],
      splits: [],
    };
  }

  const sign = input.kind === "expense" ? -1n : 1n;
  let splits: Lines["splits"];
  if (input.splits.length <= 1) {
    splits = [{ categoryId: input.splits[0]?.categoryId ?? null, amountMinor: sign * amount }];
  } else {
    splits = input.splits.map((s) => ({ categoryId: s.categoryId, amountMinor: sign * positive(s.amount, currency, "splits") }));
    if (splits.reduce((sum, s) => sum + s.amountMinor, 0n) !== sign * amount) {
      throw new InvalidTransactionError("splits", "The split amounts must add up to the total");
    }
  }
  return { entries: [{ accountId: input.accountId, currency, amountMinor: sign * amount }], splits };
}
