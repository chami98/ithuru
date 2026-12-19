"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/domain/dates";
import { FILTER_KEYS, type FilterParams } from "@/domain/filters";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };
type Key = (typeof FILTER_KEYS)[number];

const CHIP = "border-input bg-card hover:bg-surface-2 h-9 rounded-full border text-sm transition-colors pointer-coarse:h-10";
const ON = "bg-accent border-primary font-medium";

function ChipSelect({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (v: string) => void }) {
  return (
    <span className="relative inline-flex max-w-full">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(CHIP, "max-w-56 appearance-none pr-8 pl-4", value && ON)}>
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[Canvas] text-[CanvasText]">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
    </span>
  );
}

function ChipPopover({ label, active, children }: { label: string; active: boolean; children: React.ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger className={cn(CHIP, "inline-flex items-center gap-2 px-4", active && ON)}>
        {label}
        <ChevronDown aria-hidden className="size-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} aria-label={label} className="bg-popover z-40 grid w-72 gap-3 rounded-xl border p-4 shadow-lg">
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function TransactionFilters({
  params,
  accounts,
  categories,
  kinds,
  tags,
  ranges,
}: {
  params: FilterParams;
  accounts: Option[];
  categories: Option[];
  kinds: Option[];
  tags: Option[];
  ranges: { label: string; from: string; to: string }[];
}) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [text, setText] = useState(params.q ?? "");
  const search = useRef<HTMLInputElement>(null);
  const latest = useRef(params);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    latest.current = params;
  }, [params]);

  /** Every change starts again from the first page. */
  const apply = (patch: FilterParams) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    const query = new URLSearchParams();
    for (const key of FILTER_KEYS) if (next[key]) query.set(key, next[key]!);
    start(() => router.replace(query.size ? `${path}?${query}` : path, { scroll: false }));
  };
  const type = (value: string) => {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: value.trim() }), 300);
  };
  const clear = () => {
    clearTimeout(timer.current);
    setText("");
    apply(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input, textarea, select, [contenteditable=true], dialog");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const field = (key: Key, label: string, kind: "date" | "amount") => (
    <label className="grid gap-1 text-sm">
      {label}
      <Input
        type={kind === "date" ? "date" : "text"}
        inputMode={kind === "amount" ? "decimal" : undefined}
        defaultValue={params[key] ?? ""}
        key={params[key] ?? ""}
        onBlur={(e) => e.target.value !== (params[key] ?? "") && apply({ [key]: e.target.value })}
        onKeyDown={(e) => e.key === "Enter" && apply({ [key]: e.currentTarget.value })}
      />
    </label>
  );

  const name = (options: Option[], value?: string) => options.find((o) => o.value === value)?.label ?? "Unknown";
  const chips: { keys: Key[]; text: string }[] = [
    ...(params.q ? [{ keys: ["q" as Key], text: `“${params.q}”` }] : []),
    ...(params.from || params.to
      ? [{ keys: ["from", "to"] as Key[], text: `${params.from ? formatDate(params.from) : "Start"} – ${params.to ? formatDate(params.to) : "today"}` }]
      : []),
    ...(params.account ? [{ keys: ["account" as Key], text: name(accounts, params.account) }] : []),
    ...(params.category ? [{ keys: ["category" as Key], text: name(categories, params.category) }] : []),
    ...(params.kind ? [{ keys: ["kind" as Key], text: name(kinds, params.kind) }] : []),
    ...(params.status ? [{ keys: ["status" as Key], text: params.status }] : []),
    ...(params.tag ? [{ keys: ["tag" as Key], text: `#${name(tags, params.tag)}` }] : []),
    ...(params.min ? [{ keys: ["min" as Key], text: `At least ${params.min}` }] : []),
    ...(params.max ? [{ keys: ["max" as Key], text: `At most ${params.max}` }] : []),
  ];

  return (
    <div role="search" className="grid gap-3" aria-busy={pending}>
      <div className="relative">
        <Search aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          ref={search}
          type="search"
          aria-label="Search payee, note, category or tag"
          aria-keyshortcuts="/ Meta+K"
          placeholder="Search payee, note, category or tag"
          value={text}
          onChange={(e) => type(e.target.value)}
          className="h-10 pr-14 pl-9"
        />
        <kbd aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border px-1.5 text-xs pointer-coarse:hidden">
          /
        </kbd>
      </div>

      <div className="flex flex-wrap gap-2">
        <ChipPopover label="Date" active={Boolean(params.from || params.to)}>
          <div className="flex flex-wrap gap-2">
            {ranges.map((r) => (
              <Button key={r.label} variant="outline" size="sm" onClick={() => apply({ from: r.from, to: r.to })}>
                {r.label}
              </Button>
            ))}
          </div>
          {field("from", "From", "date")}
          {field("to", "To", "date")}
        </ChipPopover>
        <ChipSelect label="Account" value={params.account ?? ""} options={accounts} onChange={(v) => apply({ account: v })} />
        <ChipSelect label="Category" value={params.category ?? ""} options={categories} onChange={(v) => apply({ category: v })} />
        <ChipSelect label="Type" value={params.kind ?? ""} options={kinds} onChange={(v) => apply({ kind: v })} />
        <ChipPopover label="More" active={Boolean(params.status || params.tag || params.min || params.max)}>
          <ChipSelect
            label="Status"
            value={params.status ?? ""}
            options={["pending", "cleared", "reconciled"].map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }))}
            onChange={(v) => apply({ status: v })}
          />
          <ChipSelect label="Tag" value={params.tag ?? ""} options={tags} onChange={(v) => apply({ tag: v })} />
          {field("min", "At least", "amount")}
          {field("max", "At most", "amount")}
        </ChipPopover>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <ul aria-label="Active filters" className="contents">
            {chips.map((chip) => (
              <li key={chip.keys[0]}>
                <button
                  type="button"
                  aria-label={`Remove filter ${chip.text}`}
                  onClick={() => {
                    if (chip.keys[0] === "q") {
                      clearTimeout(timer.current);
                      setText("");
                    }
                    apply(Object.fromEntries(chip.keys.map((k) => [k, ""])));
                  }}
                  className="bg-secondary hover:bg-surface-3 inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm transition-colors pointer-coarse:min-h-10"
                >
                  {chip.text}
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" size="sm" onClick={clear}>
            Clear all
          </Button>
        </div>
      )}
    </div>
  );
}
