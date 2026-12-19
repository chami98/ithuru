"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { bulkEdit, removeTransactions } from "@/app/(app)/transactions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { undoToast } from "@/lib/undo-toast";

export type ListRow = {
  id: string;
  date: string;
  title: string;
  detail: string;
  amount: string;
  kind: string;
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

  return (
    <div className="grid gap-4">
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="accent-primary size-5"
          checked={chosen.length === rows.length}
          onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
        />
        Select all shown
      </label>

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
        <section key={day} className="grid gap-1.5">
          <h2 className="text-muted-foreground text-sm font-medium">{day}</h2>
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
                    className="hover:bg-muted focus-visible:ring-ring flex min-w-0 flex-1 items-center justify-between gap-3 py-2 pr-3 outline-none focus-visible:ring-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.title}</span>
                      <span className="text-muted-foreground block truncate text-sm">
                        {r.detail}
                        {r.tags.map((t) => ` #${t}`)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="amount block font-medium">{r.amount}</span>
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
