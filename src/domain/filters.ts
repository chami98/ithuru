import { withDescendants, type CategoryNode } from "./categories";
import { parseAmount } from "./money";

export const FILTER_KEYS = ["q", "from", "to", "account", "category", "kind", "tag", "status", "min", "max"] as const;
export type FilterParams = Partial<Record<(typeof FILTER_KEYS)[number] | "page", string>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["expense", "income", "transfer", "opening", "adjustment"] as const;
const STATUSES = ["pending", "cleared", "reconciled"] as const;

/** Reads list filters from the address bar, ignoring anything malformed. */
export function filtersFromParams(p: FilterParams, categories: CategoryNode[], baseCurrency: string) {
  const uuid = (v?: string) => (v && UUID.test(v) ? v : undefined);
  const date = (v?: string) => (v && DATE.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);
  const amount = (v?: string) => (v ? (parseAmount(v, baseCurrency) ?? undefined) : undefined);
  const chosen = (p.category ?? "").split(",").filter((c) => UUID.test(c));
  return {
    q: p.q?.trim().slice(0, 100) || undefined,
    from: date(p.from),
    to: date(p.to),
    accountId: uuid(p.account),
    categoryIds: chosen.length ? chosen.flatMap((c) => withDescendants(c, categories)) : undefined,
    kind: KINDS.find((k) => k === p.kind),
    tagId: uuid(p.tag),
    status: STATUSES.find((s) => s === p.status),
    minMinor: amount(p.min),
    maxMinor: amount(p.max),
  };
}

export function filterQuery(p: FilterParams): string {
  const query = new URLSearchParams();
  for (const key of FILTER_KEYS) if (p[key]) query.set(key, p[key]!);
  return query.toString();
}
