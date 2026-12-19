"use client";

import { ArrowLeftRight, House, Plus, Settings, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openQuickAdd } from "@/components/quick-add";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="bg-card fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-56 md:border-t-0 md:border-r md:p-4"
    >
      <p className="font-display mb-6 hidden px-3 text-2xl md:block">Ithuru</p>
      <ul className="flex justify-around md:flex-col md:gap-1">
        {ITEMS.map(({ href, label, icon: Icon }, i) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href} className={cn("flex-1 md:flex-none", i >= 2 && "order-3 md:order-none")}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring flex min-h-14 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:ring-2 md:min-h-10 md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:text-sm",
                  active ? "text-primary md:bg-accent md:text-accent-foreground font-semibold underline underline-offset-4 md:no-underline" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
        <li className="order-2 flex-1 md:hidden">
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
      </ul>
    </nav>
  );
}
