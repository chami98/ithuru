"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/category-icon";
import { bulkEdit, removeTransactions } from "@/app/(app)/transactions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { undoToast } from "@/lib/undo-toast";
import { cn } from "@/lib/utils";

export type ListRow = {
  id: string;
  date: string;
  title: string;
  detail: string;
  amount: string;
  kind: string;
  kindKey: string;
  category: string | null;
  dayTotal: string;
  status: string;
  tags: string[];
};

export function TransactionList({ rows, categories }: { rows: ListRow[]; categories: { id: string; label: string }[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [tag, setTag] = useState("");
  const [pending, start] = useTransition();
  const chosen = selected.filter((id) => rows.some((r) => r.id === id));
  const days = [...new Set(rows.map((r) => r.date))];

  const apply = (patch: Parameters<typeof bulkEdit>[1]) =>
    start(async () => {
      const count = await bulkEdit(chosen, patch);
      toast(`${count} of ${chosen.length} changed`);
      setSelected([]);
      setTag("");
    });

  /** Arrows or j and k move between rows; x ticks the one with focus. */
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const links = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>("a[data-row]")];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (at < 0) return;
    const step = e.key === "ArrowDown" || e.key === "j" ? 1 : e.key === "ArrowUp" || e.key === "k" ? -1 : 0;
    if (step) {
      e.preventDefault();
      links[at + step]?.focus();
    } else if (e.key === "x") {
      const id = links[at]!.dataset.row!;
      setSelected(chosen.includes(id) ? chosen.filter((i) => i !== id) : [...chosen, id]);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4" onKeyDown={onKey}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="accent-primary size-5"
          checked={chosen.length === rows.length}
          onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
        />
        Select all shown
      </label>
      <p className="text-muted-foreground text-xs pointer-coarse:hidden">↑ ↓ to move between rows, x to select</p>
      </div>

      {chosen.length > 0 && (
        <div role="region" aria-label="Bulk actions" className="bg-card sticky top-2 z-10 grid gap-2 rounded-xl border p-3 shadow-sm">
          <p className="text-sm font-medium">{chosen.length} selected</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <NativeSelect aria-label="Set category" value="" disabled={pending} onChange={(e) => apply({ categoryId: e.target.value })}>
              <NativeSelectOption value="">Set category…</NativeSelectOption>
              {categories.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <NativeSelect aria-label="Set status" value="" disabled={pending} onChange={(e) => apply({ status: e.target.value })}>
              <NativeSelectOption value="">Set status…</NativeSelectOption>
              <NativeSelectOption value="cleared">Cleared</NativeSelectOption>
              <NativeSelectOption value="pending">Pending</NativeSelectOption>
              <NativeSelectOption value="reconciled">Reconciled</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input aria-label="Tag to add" placeholder="Tag to add" value={tag} onChange={(e) => setTag(e.target.value)} className="w-40" />
            <Button variant="outline" disabled={pending || !tag.trim()} onClick={() => apply({ tag })}>
              Add tag
            </Button>
            <Button
              variant="outline"
              className="text-destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const ids = chosen;
                  const count = await removeTransactions(ids);
                  setSelected([]);
                  undoToast(`${count} deleted`, ids, "restore");
                })
              }
            >
              Delete
            </Button>
          </div>
        </div>
      )}

      {days.map((day) => (
        <section key={day} className="grid grid-cols-1 gap-1.5">
          <div className="text-muted-foreground flex items-baseline justify-between gap-3 text-sm font-medium">
            <h2>{day}</h2>
            <p className="amount">
              <span className="sr-only">Net for the day: </span>
              {rows.find((r) => r.date === day)!.dayTotal}
            </p>
          </div>
          <ul className="bg-card divide-y rounded-xl border">
            {rows
              .filter((r) => r.date === day)
              .map((r) => (
                <li key={r.id} className="flex items-center">
                  <label className="flex min-h-14 w-11 shrink-0 items-center justify-center">
                    <input
                      type="checkbox"
                      className="accent-primary size-5"
                      aria-label={`Select ${r.title}, ${r.amount}`}
                      checked={chosen.includes(r.id)}
                      onChange={(e) => setSelected(e.target.checked ? [...chosen, r.id] : chosen.filter((i) => i !== r.id))}
                    />
                  </label>
                  <Link
                    href={`/transactions/${r.id}`}
                    data-row={r.id}
                    className="hover:bg-surface-2 focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 self-stretch py-2 pr-3 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  >
                    <CategoryIcon name={r.category} kind={r.kindKey} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.title}</span>
                      <span className="text-muted-foreground block truncate text-sm">
                        {r.detail}
                        {r.tags.map((t) => ` #${t}`)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={cn("amount block font-medium", r.kindKey === "income" && "text-income", r.kindKey === "expense" && "text-expense")}>
                        {r.kindKey === "income" && "+"}
                        {r.amount}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {r.kind}
                        {r.status === "pending" && " · Pending"}
                        {r.status === "reconciled" && " · ✓ Reconciled"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
