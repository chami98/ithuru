import type { Progress } from "@/domain/budgets";
import { formatMoney } from "@/domain/money";

export function budgetStatus(p: Progress, currency: string): { icon: string; text: string; warn: boolean } {
  const money = (minor: bigint) => formatMoney({ minor, currency });
  if (p.state === "over") return { icon: "⚠", text: `Over by ${money(-p.leftMinor)}`, warn: true };
  if (p.state === "near") return { icon: "◔", text: `${p.percent}% used, ${money(p.leftMinor)} left`, warn: true };
  if (p.state === "fast") return { icon: "↗", text: `Spending fast: ${money(p.leftMinor)} left`, warn: false };
  return { icon: "✓", text: `On track, ${money(p.leftMinor)} left`, warn: false };
}
