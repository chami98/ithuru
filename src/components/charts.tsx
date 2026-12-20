"use client";

import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartRow = { label: string; href: string; a: number; b?: number; aText: string; bText?: string };

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const axis = { stroke: "var(--border-strong)", tick: { fill: "var(--text-secondary)" }, fontSize: 12, tickLine: false } as const;
/** The axis shows "Dec"; the table below carries the year. */
const monthOnly = (label: string) => label.split(" ")[0]!;

/**
 * A picture of the table that follows it, so it is hidden from screen readers.
 * Numbers here are only for drawing; every figure shown as text is formatted from integers.
 */
export function Chart({ rows, type, names }: { rows: ChartRow[]; type: "bars" | "line"; names: [string, string?] }) {
  const router = useRouter();
  const open = (index: unknown) => {
    const row = rows[Number(index)];
    if (row) router.push(row.href);
  };
  const tooltip = (
    <Tooltip
      cursor={{ fill: "var(--surface-2)" }}
      contentStyle={{ background: "var(--surface-1)", border: "1px solid var(--border-subtle)", borderRadius: 8, fontSize: 13 }}
      labelStyle={{ color: "var(--text-primary)" }}
      itemStyle={{ color: "var(--text-primary)" }}
      formatter={(_value, _name, item) => (item.dataKey === "a" ? item.payload.aText : item.payload.bText)}
    />
  );
  const grid = <CartesianGrid stroke="var(--border-subtle)" vertical={false} />;

  return (
    <div aria-hidden className="grid gap-2">
      {/* Our own key, under the chart, so it can never sit on top of the month names. */}
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {type === "bars" ? (
            <BarChart data={rows} barGap={2} accessibilityLayer={false} onClick={(s) => open(s?.activeTooltipIndex)} className="cursor-pointer">
              {grid}
              <XAxis dataKey="label" {...axis} tickFormatter={monthOnly} />
              <YAxis {...axis} width={44} axisLine={false} tickFormatter={(v) => compact.format(v)} />
              {tooltip}
              <Bar dataKey="a" name={names[0]} fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
              {names[1] && <Bar dataKey="b" name={names[1]} fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />}
            </BarChart>
          ) : (
            <LineChart data={rows} accessibilityLayer={false} onClick={(s) => open(s?.activeTooltipIndex)} className="cursor-pointer">
              {grid}
              <XAxis dataKey="label" {...axis} tickFormatter={monthOnly} />
              <YAxis {...axis} width={44} axisLine={false} tickFormatter={(v) => compact.format(v)} />
              {tooltip}
              <Line dataKey="a" name={names[0]} stroke="var(--series-1)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "var(--surface-1)" }} isAnimationActive={false} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {names[1] && (
        <p className="flex flex-wrap justify-center gap-4 text-sm">
          {[names[0], names[1]].map((name, i) => (
            <span key={name} className="inline-flex items-center gap-2">
              <span className="size-3 rounded-sm" style={{ background: `var(--series-${i + 1})` }} />
              {name}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
