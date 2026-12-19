import { daysBetween, memoryTokens } from "./text";

export type Comparable = { id: string; date: string; accountId: string; amountMinor: bigint; payee: string };

/** Same account and amount, within two days, and payees that do not contradict each other. */
export function looksLikeDuplicate(a: Omit<Comparable, "id">, b: Omit<Comparable, "id">): boolean {
  if (a.accountId !== b.accountId || a.amountMinor !== b.amountMinor) return false;
  if (Math.abs(daysBetween(a.date, b.date)) > 2) return false;
  const left = memoryTokens(a.payee);
  const right = new Set(memoryTokens(b.payee));
  return left.length === 0 || right.size === 0 || left.some((t) => right.has(t));
}

export function findDuplicatePairs<T extends Comparable>(rows: T[]): [T, T][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = `${row.accountId}:${row.amountMinor}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const pairs: [T, T][] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length && daysBetween(group[i]!.date, group[j]!.date) <= 2; j++) {
        if (looksLikeDuplicate(group[i]!, group[j]!)) pairs.push([group[i]!, group[j]!]);
      }
    }
  }
  return pairs;
}
