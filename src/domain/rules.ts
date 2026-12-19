import type { CategoryNode } from "./categories";
import { normalizeName } from "./text";

export type Rule = { contains: string; categoryId: string | null; payee: string; tag: string; priority: number };

/** The first matching rule wins, lowest priority number first. */
export function applyRules(text: string, kind: "expense" | "income", rules: Rule[], categories: CategoryNode[]) {
  const haystack = normalizeName(text);
  const rule = [...rules].sort((a, b) => a.priority - b.priority).find((r) => haystack.includes(normalizeName(r.contains)));
  if (!rule) return null;
  const category = categories.find((c) => c.id === rule.categoryId && c.kind === kind);
  return { categoryId: category?.id ?? null, payee: rule.payee, tag: rule.tag };
}
