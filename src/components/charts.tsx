"use client";

import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartRow = { label: string; href: string; a: number; b?: number; aText: string; bText?: string };

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const axis = { stroke: "var(--muted-foreground)", fontSize: 12, tickLine: false } as const;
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
      cursor={{ fill: "var(--muted)" }}
      contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 13 }}
      labelStyle={{ color: "var(--foreground)" }}
      itemStyle={{ color: "var(--foreground)" }}
      formatter={(_value, _name, item) => (item.dataKey === "a" ? item.payload.aText : item.payload.bText)}
    />
  );
  const grid = <CartesianGrid stroke="var(--border)" vertical={false} />;
  const legend = names[1] && <Legend wrapperStyle={{ fontSize: 13 }} formatter={(v) => <span style={{ color: "var(--foreground)" }}>{v}</span>} />;

  return (
    <div className="h-56 w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        {type === "bars" ? (
          <BarChart data={rows} barGap={2} accessibilityLayer={false} onClick={(s) => open(s?.activeTooltipIndex)} className="cursor-pointer">
            {grid}
            <XAxis dataKey="label" {...axis} tickFormatter={monthOnly} />
            <YAxis {...axis} width={44} axisLine={false} tickFormatter={(v) => compact.format(v)} />
            {tooltip}
            {legend}
            <Bar dataKey="a" name={names[0]} fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            {names[1] && <Bar dataKey="b" name={names[1]} fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />}
          </BarChart>
        ) : (
          <LineChart data={rows} accessibilityLayer={false} onClick={(s) => open(s?.activeTooltipIndex)} className="cursor-pointer">
            {grid}
            <XAxis dataKey="label" {...axis} tickFormatter={monthOnly} />
            <YAxis {...axis} width={44} axisLine={false} tickFormatter={(v) => compact.format(v)} />
            {tooltip}
            <Line dataKey="a" name={names[0]} stroke="var(--series-1)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "var(--card)" }} isAnimationActive={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
