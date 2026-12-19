import type { FieldSpec } from "@/components/data-form";
import { sortedByLabel, type CategoryNode } from "@/domain/categories";
import { toDecimalString } from "@/domain/money";

type Rule = {
  name: string;
  kind: string;
  accountId: string;
  toAccountId: string | null;
  amountMinor: bigint;
  categoryId: string | null;
  frequency: string;
  interval: number;
  anchorDate: string;
  endDate: string | null;
  autoPost: boolean;
};

export function ruleFields(accounts: { id: string; name: string; currency: string }[], categories: CategoryNode[], today: string, r?: Rule): FieldSpec[] {
  const accountOptions = accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.currency})` }));
  const categoryOptions = (kind: "expense" | "income") => [
    { value: "", label: "Uncategorised" },
    ...sortedByLabel(categories, kind).map((c) => ({ value: c.id, label: c.label })),
  ];
  const currency = accounts.find((a) => a.id === r?.accountId)?.currency;
  return [
    { name: "name", label: "Name", value: r?.name, required: true },
    {
      name: "kind",
      label: "Type",
      type: "select",
      value: r?.kind ?? "expense",
      options: [
        { value: "expense", label: "Bill or payment" },
        { value: "income", label: "Income, such as salary" },
        { value: "transfer", label: "Transfer" },
      ],
    },
    { name: "amount", label: "Amount", type: "amount", currencyFrom: { field: "accountId", map: Object.fromEntries(accounts.map((a) => [a.id, a.currency])) }, value: r && currency ? toDecimalString(r.amountMinor, currency) : "", required: true },
    { name: "accountId", label: "Account", type: "select", value: r?.accountId, options: accountOptions },
    { name: "toAccountId", label: "To account", type: "select", value: r?.toAccountId ?? "", options: [{ value: "", label: "Choose…" }, ...accountOptions], when: { field: "kind", in: ["transfer"] } },
    { name: "expenseCategory", label: "Category", type: "select", value: r?.kind === "expense" ? (r.categoryId ?? "") : "", options: categoryOptions("expense"), when: { field: "kind", in: ["expense"] } },
    { name: "incomeCategory", label: "Category", type: "select", value: r?.kind === "income" ? (r.categoryId ?? "") : "", options: categoryOptions("income"), when: { field: "kind", in: ["income"] } },
    {
      name: "frequency",
      label: "Repeats",
      type: "select",
      value: r?.frequency ?? "monthly",
      options: [
        { value: "weekly", label: "Weekly" },
        { value: "monthly", label: "Monthly" },
        { value: "yearly", label: "Yearly" },
      ],
    },
    { name: "interval", label: "Every how many weeks, months or years", type: "number", value: String(r?.interval ?? 1) },
    { name: "anchorDate", label: "Next due date", type: "date", value: r?.anchorDate ?? today },
    { name: "endDate", label: "Last date (optional)", type: "date", value: r?.endDate ?? "" },
    { name: "autoPost", label: "Record it automatically on the due date", type: "checkbox", value: r?.autoPost ? "on" : "" },
  ];
}
