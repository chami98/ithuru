"use client";

import { ArrowLeftRight, CalendarDays, ChartColumn, Ellipsis, House, PiggyBank, Plus, Settings, Target, Upload, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openQuickAdd } from "@/components/quick-add";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: typeof House; also?: string[] };

const DESKTOP: Item[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/bills", label: "Bills", icon: CalendarDays },
  { href: "/reports", label: "Reports", icon: ChartColumn, also: ["/review"] },
  { href: "/import", label: "Import", icon: Upload, also: ["/inbox"] },
  { href: "/settings", label: "Settings", icon: Settings },
];
/** Two either side of the Add button. */
const MOBILE: Item[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/budgets", label: "Plan", icon: PiggyBank, also: ["/goals", "/bills"] },
  { href: "/more", label: "More", icon: Ellipsis, also: ["/accounts", "/settings", "/reports", "/review", "/import", "/inbox"] },
];

function isActive(path: string, { href, also = [] }: Item) {
  return href === "/" ? path === "/" : [href, ...also].some((p) => path.startsWith(p));
}

function NavLink({ item, path }: { item: Item; path: string }) {
  const active = isActive(path, item);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-ring flex min-h-14 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:ring-2 md:min-h-10 md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:text-sm",
        active ? "text-primary md:bg-accent md:text-accent-foreground font-semibold underline underline-offset-4 md:no-underline" : "text-muted-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {item.label}
    </Link>
  );
}

export function Nav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="bg-card fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-56 md:border-t-0 md:border-r md:p-4"
    >
      <p className="font-display mb-6 hidden px-3 text-2xl md:block">Ithuru</p>
      <ul className="hidden md:grid md:gap-1">
        {DESKTOP.map((item) => (
          <li key={item.href}>
            <NavLink item={item} path={path} />
          </li>
        ))}
      </ul>
      <ul className="grid grid-cols-5 md:hidden">
        {MOBILE.slice(0, 2).map((item) => (
          <li key={item.href}>
            <NavLink item={item} path={path} />
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={openQuickAdd}
            className="focus-visible:ring-ring text-primary flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs font-semibold outline-none focus-visible:ring-2"
          >
            <span className="bg-primary text-primary-foreground rounded-full p-1">
              <Plus className="size-5" aria-hidden />
            </span>
            Add
          </button>
        </li>
        {MOBILE.slice(2).map((item) => (
          <li key={item.href}>
            <NavLink item={item} path={path} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
