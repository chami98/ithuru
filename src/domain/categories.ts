export type CategoryKind = "expense" | "income";
export type CategoryNode = { id: string; parentId: string | null; name: string; kind: CategoryKind };

export const DEFAULT_CATEGORIES: Record<CategoryKind, [string, string[]][]> = {
  expense: [
    ["Food", ["Groceries", "Lunch", "Dining out", "Coffee"]],
    ["Transport", ["Fuel", "Bus & train", "Ride hailing"]],
    ["Home", ["Rent", "Electricity", "Water", "Internet", "Phone"]],
    ["Health", ["Medicine"]],
    ["Shopping", ["Clothes"]],
    ["Entertainment", ["Subscriptions"]],
    ["Education", []],
    ["Gifts & donations", []],
    ["Fees & charges", []],
    ["Other", []],
  ],
  income: [["Salary", []], ["Freelance", []], ["Interest", []], ["Other income", []]],
};

/** "Food › Lunch" for a child, "Food" for a top level category. */
export function categoryLabel(id: string, all: CategoryNode[]): string {
  const byId = new Map(all.map((c) => [c.id, c]));
  const names: string[] = [];
  for (let c = byId.get(id); c && names.length < 5; c = c.parentId ? byId.get(c.parentId) : undefined) {
    names.unshift(c.name);
  }
  return names.join(" › ");
}

/** The category and everything nested under it. */
export function withDescendants(id: string, all: CategoryNode[]): string[] {
  return [id, ...all.filter((c) => c.parentId === id).flatMap((c) => withDescendants(c.id, all))];
}

export function sortedByLabel(all: CategoryNode[], kind: CategoryKind) {
  return all
    .filter((c) => c.kind === kind)
    .map((c) => ({ id: c.id, label: categoryLabel(c.id, all) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
