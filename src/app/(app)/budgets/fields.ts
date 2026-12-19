import type { FieldSpec } from "@/components/data-form";
import { sortedByLabel, type CategoryNode } from "@/domain/categories";
import { CURRENCY_CODES, toDecimalString } from "@/domain/money";

type Existing = {
  name: string;
  period: string;
  amountMinor: bigint;
  currency: string;
  startDate: string;
  endDate: string | null;
  rollover: boolean;
  reservesMoney: boolean;
  categoryIds: string[];
};

export function budgetFields(categories: CategoryNode[], baseCurrency: string, today: string, b?: Existing): FieldSpec[] {
  return [
    { name: "name", label: "Name", value: b?.name, required: true },
    { name: "amount", label: "Amount", type: "amount", value: b && toDecimalString(b.amountMinor, b.currency), required: true },
    { name: "currency", label: "Currency", type: "select", value: b?.currency ?? baseCurrency, options: CURRENCY_CODES.map((c) => ({ value: c, label: c })) },
    {
      name: "period",
      label: "Repeats",
      type: "select",
      value: b?.period ?? "monthly",
      options: [
        { value: "weekly", label: "Every week" },
        { value: "monthly", label: "Every month" },
        { value: "yearly", label: "Every year" },
        { value: "once", label: "One time only" },
      ],
    },
    { name: "startDate", label: "Starts", type: "date", value: b?.startDate ?? today },
    { name: "endDate", label: "Ends", type: "date", value: b?.endDate ?? "", when: { field: "period", in: ["once"] } },
    {
      name: "categories",
      label: "Categories",
      type: "choices",
      hint: "Subcategories are included. Leave all empty to cap all spending.",
      value: b?.categoryIds.join(","),
      options: sortedByLabel(categories, "expense").map((c) => ({ value: c.id, label: c.label })),
    },
    { name: "rollover", label: "Carry unused money to the next period", type: "checkbox", value: b?.rollover ? "on" : "", when: { field: "period", in: ["weekly", "monthly", "yearly"] } },
    {
      name: "reservesMoney",
      label: "Reserve this money",
      type: "checkbox",
      value: !b || b.reservesMoney ? "on" : "",
      hint: "Reserved money is not counted as safe to spend. Needs at least one category.",
    },
  ];
}
