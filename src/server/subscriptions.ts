import "server-only";
import { detectSubscriptions, type Charge } from "@/domain/subscriptions";
import { addDays, normalizeName } from "@/domain/text";
import { requireUser } from "./session";

export async function loadSuggestions() {
  const { repos, today } = await requireUser();
  const [rows, rules, dismissed] = await Promise.all([
    repos.transactions.list({ kind: "expense", from: addDays(today, -800), to: today, limit: 3000 }),
    repos.recurring.rules(),
    repos.recurring.dismissed(),
  ]);
  const known = new Set(rules.map((r) => normalizeName(r.name)));
  const charges: Charge[] = rows.map((r) => ({
    date: r.date,
    payee: r.payee,
    amountMinor: -r.entries[0]!.amountMinor,
    currency: r.entries[0]!.currency,
    accountId: r.entries[0]!.accountId,
    categoryId: r.splits[0]?.categoryId ?? null,
  }));
  return detectSubscriptions(charges, today).filter((s) => !dismissed.has(s.key) && !known.has(normalizeName(s.payee)));
}
