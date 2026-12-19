import { parseAmount } from "./money";
import { memoryTokens, normalizeName, addDays } from "./text";
import { applyRules, type Rule } from "./rules";
import { categoryLabel, type CategoryNode } from "./categories";

export type QuickAccount = { id: string; name: string; aliases: string[]; currency: string; type: string };
export type Memory = { token: string; categoryId: string; accountId: string; count: number };
export type QuickContext = {
  accounts: QuickAccount[];
  categories: CategoryNode[];
  memory: Memory[];
  today: string;
  defaultAccountId: string | null;
  /** The person's own rules, which beat anything learned. */
  rules?: Rule[];
};

export type QuickDraft = {
  kind: "expense" | "income" | "transfer";
  amountMinor: bigint | null;
  currency: string;
  accountId: string | null;
  toAccountId: string | null;
  categoryId: string | null;
  payee: string;
  tags: string[];
  date: string;
  /** Fields that were guessed rather than typed, so the preview can flag them. */
  assumed: ("account" | "category")[];
  /** Words to remember the chosen category by. */
  tokens: string[];
  problems: string[];
};

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function readDate(word: string, today: string): string | null {
  if (word === "today") return today;
  if (word === "yesterday") return addDays(today, -1);
  const weekday = WEEKDAYS.findIndex((d) => word === d || word === d.slice(0, 3));
  if (weekday >= 0) {
    const current = new Date(`${today}T00:00:00Z`).getUTCDay();
    return addDays(today, -(((current - weekday + 7) % 7) || 7));
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(word) && !Number.isNaN(Date.parse(word)) && addDays(word, 0) === word ? word : null;
}

/** Longest run of words that names something. Removes the words it used. */
function take<T>(words: (string | null)[], names: Map<string, T>): { value: T; at: number } | null {
  for (let size = 3; size >= 1; size--) {
    for (let at = 0; at + size <= words.length; at++) {
      const run = words.slice(at, at + size);
      if (run.some((w) => w === null)) continue;
      const value = names.get(run.join(" ").toLowerCase());
      if (value !== undefined) {
        words.fill(null, at, at + size);
        return { value, at };
      }
    }
  }
  return null;
}

/** "450 lunch cash", "salary +85000", "5000 bank to cash", "1.5k fuel yesterday #trip" */
export function parseQuickAdd(input: string, ctx: QuickContext): QuickDraft {
  const words: (string | null)[] = input.trim().split(/\s+/).filter(Boolean);
  let date = ctx.today;
  let income = false;
  let amountText: string | null = null;
  const tags: string[] = [];
  let payee = "";

  words.forEach((word, i) => {
    if (word === null) return;
    const lower = word.toLowerCase();
    const found = readDate(lower, ctx.today);
    if (word.startsWith("#") && word.length > 1) {
      tags.push(lower.slice(1));
    } else if (word.startsWith("@") && word.length > 1) {
      payee = word.slice(1).replaceAll("_", " ");
    } else if (found) {
      date = found;
    } else if (amountText === null && parseAmount(word.replace(/^(rs\.?|lkr)/i, "").replace(/^\+/, ""), "KWD") !== null) {
      income = word.startsWith("+");
      amountText = word.replace(/^(rs\.?|lkr)/i, "").replace(/^\+/, "");
    } else return;
    words[i] = null;
  });

  const accountNames = new Map<string, QuickAccount>();
  for (const a of ctx.accounts) {
    accountNames.set(normalizeName(a.name), a);
    for (const alias of a.aliases) accountNames.set(alias, a);
  }
  const first = take(words, accountNames);
  const second = take(words, accountNames);

  let kind: QuickDraft["kind"] = income ? "income" : "expense";
  let account = first?.value ?? null;
  let to: QuickAccount | null = null;
  const toWord = words.findIndex((w) => w?.toLowerCase() === "to");
  if (first && second && toWord >= 0) {
    const [from, into] = [first, second].sort((a, b) => a.at - b.at);
    kind = "transfer";
    account = from!.value;
    to = into!.value;
    words[toWord] = null;
  }

  const rest = words.filter((w): w is string => w !== null);
  const assumed: QuickDraft["assumed"] = [];
  const problems: string[] = [];
  const tokens = memoryTokens(payee, ...rest);

  let categoryId: string | null = null;
  if (kind !== "transfer") {
    // Past choices first: they are the person's own answer for these words.
    const scores = new Map<string, number>();
    for (const m of ctx.memory) if (tokens.includes(m.token)) scores.set(m.categoryId, (scores.get(m.categoryId) ?? 0) + m.count);
    const learned = [...scores].sort((a, b) => b[1] - a[1])[0]?.[0];

    const categoryNames = new Map<string, CategoryNode>();
    for (const c of ctx.categories) categoryNames.set(normalizeName(c.name), c);
    const named = take([...words], categoryNames)?.value;

    const learnedNode = ctx.categories.find((c) => c.id === learned);
    const rule = applyRules(rest.join(" "), kind, ctx.rules ?? [], ctx.categories);
    if (rule?.payee) payee ||= rule.payee;
    if (rule?.tag) tags.push(rule.tag);
    const ruled = ctx.categories.find((c) => c.id === rule?.categoryId);
    const chosen = ruled ?? learnedNode ?? named;
    if (chosen) {
      categoryId = chosen.id;
      if (chosen.kind === "income") kind = "income";
      else if (income) categoryId = null;
      if (chosen !== named) assumed.push("category");
    }
  }

  if (!account) {
    const learned = ctx.memory
      .filter((m) => tokens.includes(m.token))
      .sort((a, b) => b.count - a.count)[0]?.accountId;
    account =
      ctx.accounts.find((a) => a.id === learned) ??
      ctx.accounts.find((a) => a.id === ctx.defaultAccountId) ??
      ctx.accounts.find((a) => a.type === "cash") ??
      ctx.accounts[0] ??
      null;
    if (account) assumed.push("account");
    else problems.push("Add an account first");
  }

  const currency = account?.currency ?? "LKR";
  const amountMinor = amountText === null ? null : parseAmount(amountText, currency);
  if (amountMinor === null || amountMinor <= 0n) problems.push("Type an amount, for example 450");
  if (kind === "transfer" && to && account && to.id === account.id) problems.push("Choose two different accounts");
  if (kind === "transfer" && to && account && to.currency !== account.currency) {
    problems.push("Use the full form for transfers between currencies");
  }

  // The category word doubles as the description unless there is something more specific.
  const category = categoryId ? categoryLabel(categoryId, ctx.categories).split(" › ").pop()!.toLowerCase() : "";
  if (!payee) payee = rest.filter((w) => w.toLowerCase() !== category).join(" ");

  return {
    kind,
    amountMinor: amountMinor !== null && amountMinor > 0n ? amountMinor : null,
    currency,
    accountId: account?.id ?? null,
    toAccountId: to?.id ?? null,
    categoryId,
    payee,
    tags: [...new Set(tags)],
    date,
    assumed,
    tokens,
    problems,
  };
}
