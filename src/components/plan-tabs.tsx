import Link from "next/link";
import { cn } from "@/lib/utils";

export function PlanTabs({ current }: { current: "budgets" | "goals" | "bills" }) {
  return (
    <nav aria-label="Plan" className="bg-secondary flex gap-1 rounded-lg p-1">
      {(["budgets", "goals", "bills"] as const).map((tab) => (
        <Link
          key={tab}
          href={`/${tab}`}
          aria-current={current === tab ? "page" : undefined}
          className={cn(
            "flex min-h-9 flex-1 items-center justify-center rounded-md text-sm capitalize",
            current === tab ? "bg-card font-semibold shadow-sm" : "text-foreground",
          )}
        >
          {tab}
        </Link>
      ))}
    </nav>
  );
}
