import type { FieldSpec } from "@/components/data-form";
import { CURRENCY_CODES, toDecimalString } from "@/domain/money";

export function goalFields(
  accounts: { id: string; name: string; currency: string }[],
  baseCurrency: string,
  g?: { name: string; targetMinor: bigint; currency: string; targetDate: string | null; linkedAccountId: string | null },
): FieldSpec[] {
  return [
    { name: "name", label: "What are you saving for?", value: g?.name, required: true },
    { name: "target", label: "Target amount", type: "amount", value: g && toDecimalString(g.targetMinor, g.currency), required: true },
    { name: "currency", label: "Currency", type: "select", value: g?.currency ?? baseCurrency, options: CURRENCY_CODES.map((c) => ({ value: c, label: c })) },
    { name: "targetDate", label: "Target date (optional)", type: "date", value: g?.targetDate ?? "" },
    {
      name: "linkedAccountId",
      label: "Where the money is kept (optional)",
      type: "select",
      value: g?.linkedAccountId ?? "",
      options: [{ value: "", label: "Not linked" }, ...accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.currency})` }))],
    },
  ];
}
