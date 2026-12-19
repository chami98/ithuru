import { parseDate, parseStatementAmount } from "./import";
import { CURRENCIES, type CurrencyCode } from "./money";

export type SmsDraft = {
  kind: "expense" | "income";
  amountMinor: bigint;
  currency: CurrencyCode;
  date: string;
  payee: string;
  /** Last digits of the account or card, to pick the right account. */
  digits: string | null;
  /** Fields the message did not give, filled with a default. */
  assumed: ("direction" | "date")[];
};

export type SmsResult = { ok: true; draft: SmsDraft } | { ok: false; reason: string };

const CODES = Object.keys(CURRENCIES).join("|");
const AMOUNT = new RegExp(`(?:\\b(${CODES})|\\b(Rs)\\.?)\\s*([0-9][0-9,]*(?:\\.[0-9]+)?)`, "gi");
const BALANCE_BEFORE = /(bal(ance)?|limit|avl|available)[\s.:is-]*$/i;
const OUT = /\b(debit(ed)?|spent|purchase[d]?|withdraw(n|al)?|paid|payment|charged|used|deducted|sent|transferred from)\b/i;
const IN = /\b(credit(ed)?(?! card)|deposit(ed)?|received|refund(ed)?|reversal|reversed|salary)\b/i;

/** Reads one bank SMS or app alert. Works entirely on the device; the text is not stored. */
export function parseSms(message: string, today: string): SmsResult {
  const text = message.replace(/\s+/g, " ").trim();
  if (/\b(otp|one[- ]time|verification code|do not share)\b/i.test(text)) {
    return { ok: false, reason: "This looks like a one-time code. Do not paste those anywhere." };
  }
  if (/\b(declined|unsuccessful|failed|rejected)\b/i.test(text)) {
    return { ok: false, reason: "This says the transaction did not go through." };
  }

  const amounts = [...text.matchAll(AMOUNT)].filter((m) => !BALANCE_BEFORE.test(text.slice(0, m.index)));
  const match = amounts[0];
  if (!match) return { ok: false, reason: "No amount with a currency (such as LKR or Rs.) was found." };
  const currency = (match[1]?.toUpperCase() ?? "LKR") as CurrencyCode;
  const amount = parseStatementAmount(match[3]!.replace(/[.,]$/, ""), currency);
  if (amount === null || amount <= 0n) return { ok: false, reason: "The amount could not be read." };

  const assumed: SmsDraft["assumed"] = [];
  const out = OUT.exec(text);
  const into = IN.exec(text);
  // "Credit card purchase" mentions both, so whichever verb comes first decides.
  const kind = into && (!out || into.index < out.index) ? "income" : "expense";
  if (!out && !into) assumed.push("direction");

  const dateText = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-](?:\d{1,2}|[A-Za-z]{3})[/.-]\d{2,4})\b/.exec(text)?.[1];
  let date = dateText ? parseDate(dateText, "dmy") : null;
  if (!date || date > today) {
    date = today;
    assumed.push("date");
  }

  const digits = /(?:a\/c|acc(?:oun)?t|card)[^0-9]{0,20}?[*xX.\s-]*(\d{3,6})\b/i.exec(text)?.[1] ?? null;
  const place = new RegExp(
    `\\b(?:${kind === "income" ? "from" : "at|to"})\\s+(?!your\\b|a/c|account|acc\\b|card)([A-Za-z0-9&'*.\\- ]{2,40}?)(?=\\s+(?:on|at|using|via|ref|avl|available|bal|balance|for)\\b|[.,;](?:\\s|$)|\\s+\\d{1,2}[/.-]|$)`,
    "i",
  ).exec(text)?.[1];

  return { ok: true, draft: { kind, amountMinor: amount, currency, date, payee: (place ?? "").trim(), digits, assumed } };
}

/** Several messages pasted together, separated by blank lines. */
export const splitMessages = (text: string) => text.split(/\n\s*\n/).map((m) => m.trim()).filter(Boolean).slice(0, 20);
