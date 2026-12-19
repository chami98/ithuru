"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { v7 as uuidv7 } from "uuid";
import { commitImport, previewImport, readFile, undoImport } from "@/app/(app)/import/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatDate } from "@/domain/dates";
import type { Mapping } from "@/domain/import";
import { formatMoney } from "@/domain/money";

type Loaded = { fileName: string; headers: string[]; rows: string[][]; mapping: Mapping };
type Preview = Awaited<ReturnType<typeof previewImport>>;

export function Importer({ accounts }: { accounts: { id: string; name: string }[] }) {
  const [accountId, setAccountId] = useState(accounts[0]!.id);
  const [file, setFile] = useState<Loaded | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [batchId, setBatchId] = useState("");
  const [done, setDone] = useState<{ count: number; batchId: string; undone?: boolean } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const reset = () => {
    setFile(null);
    setPreview(null);
    setError("");
  };
  const setMapping = (patch: Partial<Mapping>) => {
    setFile((f) => f && { ...f, mapping: { ...f.mapping, ...patch } });
    setPreview(null);
  };

  const columnSelect = (label: string, key: "date" | "amount" | "debit" | "credit" | "payee" | "note" | "category", optional = true) => (
    <label className="grid gap-1 text-sm">
      {label}
      <NativeSelect value={file!.mapping[key] ?? ""} onChange={(e) => setMapping({ [key]: e.target.value === "" ? null : Number(e.target.value) })}>
        {optional && <NativeSelectOption value="">Not in this file</NativeSelectOption>}
        {file!.headers.map((h, i) => (
          <NativeSelectOption key={i} value={i}>
            {h || `Column ${i + 1}`}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  );

  if (done) {
    return (
      <div role="status" className="bg-card grid justify-items-start gap-3 rounded-xl border p-5">
        <p className="font-medium">
          {done.undone ? "Import undone. Nothing from that file remains." : `✓ Imported ${done.count} transactions.`}
        </p>
        <div className="flex flex-wrap gap-2">
          {!done.undone && (
            <>
              <Button asChild>
                <Link href={`/transactions?account=${accountId}`}>See them</Link>
              </Button>
              <Button
                variant="outline"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await undoImport(done.batchId);
                    setDone({ ...done, undone: true });
                  })
                }
              >
                Undo import
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={() => (reset(), setDone(null))}>
            Import another file
          </Button>
        </div>
      </div>
    );
  }

  const chosen = preview ? preview.rows.filter((r) => !skipped.has(r.line)) : [];

  return (
    <div className="grid gap-6">
      <form
        className="bg-card grid gap-3 rounded-xl border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          start(async () => {
            reset();
            const result = await readFile(data);
            if ("error" in result) return setError(result.error!);
            setFile(result);
          });
        }}
      >
        <label className="grid gap-1 text-sm">
          Import into
          <NativeSelect name="accountId" value={accountId} onChange={(e) => (setAccountId(e.target.value), reset())}>
            {accounts.map((a) => (
              <NativeSelectOption key={a.id} value={a.id}>
                {a.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">
          CSV or Excel file
          <Input name="file" type="file" accept=".csv,.tsv,.txt,.xlsx" required />
        </label>
        <Button type="submit" className="justify-self-start" disabled={pending}>
          Read file
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-destructive">
          Error: {error}
        </p>
      )}

      {file && (
        <section className="grid gap-3">
          <h2 className="font-display text-xl">Match the columns</h2>
          <p className="text-muted-foreground text-sm">
            {file.rows.length} rows in {file.fileName}. First row: {file.rows[0]!.join(" | ").slice(0, 200)}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {columnSelect("Date", "date", false)}
            <label className="grid gap-1 text-sm">
              Date order
              <NativeSelect value={file.mapping.dateFormat} onChange={(e) => setMapping({ dateFormat: e.target.value as Mapping["dateFormat"] })}>
                <NativeSelectOption value="dmy">Day, month, year</NativeSelectOption>
                <NativeSelectOption value="mdy">Month, day, year</NativeSelectOption>
                <NativeSelectOption value="ymd">Year, month, day</NativeSelectOption>
              </NativeSelect>
            </label>
            <label className="grid gap-1 text-sm sm:col-span-2">
              Amounts are in
              <NativeSelect
                value={file.mapping.amount === null ? "two" : "one"}
                onChange={(e) =>
                  setMapping(e.target.value === "one" ? { amount: 0, debit: null, credit: null } : { amount: null, debit: 0, credit: 0 })
                }
              >
                <NativeSelectOption value="one">One column</NativeSelectOption>
                <NativeSelectOption value="two">Separate money-out and money-in columns</NativeSelectOption>
              </NativeSelect>
            </label>
            {file.mapping.amount === null ? (
              <>
                {columnSelect("Money out", "debit")}
                {columnSelect("Money in", "credit")}
              </>
            ) : (
              <>
                {columnSelect("Amount", "amount", false)}
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="accent-primary size-5"
                    checked={file.mapping.positiveIsExpense}
                    onChange={(e) => setMapping({ positiveIsExpense: e.target.checked })}
                  />
                  Positive numbers are spending
                </label>
              </>
            )}
            {columnSelect("Payee or description", "payee")}
            {columnSelect("Note", "note")}
            {columnSelect("Category", "category")}
          </div>
          <Button
            className="justify-self-start"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await previewImport(accountId, file.rows, file.mapping);
                setPreview(result);
                setSkipped(new Set(result.rows.filter((r) => r.duplicate).map((r) => r.line)));
                setBatchId(uuidv7());
              })
            }
          >
            Preview
          </Button>
        </section>
      )}

      {preview && file && (
        <section className="grid gap-3">
          <h2 className="font-display text-xl">Check before importing</h2>
          <p className="text-sm" role="status">
            {chosen.length} of {preview.rows.length} will be imported. {preview.rows.filter((r) => r.duplicate).length} look already
            recorded and are unticked. {preview.errors.length} rows cannot be read.
          </p>
          {preview.errors.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer">Rows that will be left out</summary>
              <ul className="mt-1 grid gap-1">
                {preview.errors.slice(0, 50).map((e) => (
                  <li key={e.line}>
                    Row {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <ul className="bg-card max-h-96 divide-y overflow-y-auto rounded-xl border" tabIndex={0} aria-label="Rows to import">
            {preview.rows.map((r) => (
              <li key={r.line}>
                <label className="flex items-center gap-3 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    className="accent-primary size-5 shrink-0"
                    checked={!skipped.has(r.line)}
                    onChange={(e) => {
                      const next = new Set(skipped);
                      if (e.target.checked) next.delete(r.line);
                      else next.add(r.line);
                      setSkipped(next);
                    }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{r.payee || "No description"}</span>
                    <span className="text-muted-foreground block truncate">
                      {formatDate(r.date)} · {r.category || "Uncategorised"}
                      {r.duplicate && " · ⚠ Possible duplicate"}
                    </span>
                  </span>
                  <span className="amount shrink-0">
                    {r.amountMinor > 0n ? "+" : ""}
                    {formatMoney({ minor: r.amountMinor, currency: preview.currency })}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <Button
            size="lg"
            className="justify-self-start"
            disabled={pending || chosen.length === 0}
            onClick={() =>
              start(async () => {
                const result = await commitImport({
                  batchId,
                  accountId,
                  fileName: file.fileName,
                  data: file.rows,
                  mapping: file.mapping,
                  lines: chosen.map((r) => r.line),
                });
                if ("error" in result) return setError(result.error!);
                setDone({ count: result.count, batchId });
              })
            }
          >
            Import {chosen.length} transactions
          </Button>
        </section>
      )}
    </div>
  );
}
