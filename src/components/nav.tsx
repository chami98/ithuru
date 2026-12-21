"use client";

import {
  ArrowLeftRight,
  CalendarDays,
  ChartColumn,
  Ellipsis,
  House,
  Moon,
  PanelLeft,
  PiggyBank,
  Plus,
  Settings,
  Sun,
  Target,
  Upload,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { Logo, LogoMark } from "@/components/logo";
import { openQuickAdd } from "@/components/quick-add";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: typeof House; also?: string[] };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/", label: "Home", icon: House },
      { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
      { href: "/accounts", label: "Accounts", icon: Wallet },
    ],
  },
  {
    title: "Plan",
    items: [
      { href: "/budgets", label: "Budgets", icon: PiggyBank },
      { href: "/goals", label: "Goals", icon: Target },
      { href: "/bills", label: "Bills", icon: CalendarDays },
    ],
  },
  { title: "Insights", items: [{ href: "/reports", label: "Reports", icon: ChartColumn, also: ["/review"] }] },
  {
    title: "Tools",
    items: [
      { href: "/import", label: "Import", icon: Upload, also: ["/inbox"] },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

/** Two either side of the Add button. Everything else is under More. */
const MOBILE: Item[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/more", label: "More", icon: Ellipsis, also: ["/accounts", "/goals", "/bills", "/settings", "/reports", "/review", "/import", "/inbox"] },
];

function isActive(path: string, { href, also = [] }: Item) {
  return href === "/" ? path === "/" : [href, ...also].some((p) => path.startsWith(p));
}

const ROW =
  "text-muted-foreground hover:bg-surface-2 hover:text-foreground relative flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-sm transition-colors pointer-coarse:min-h-11";

function SideLink({ item, path }: { item: Item; path: string }) {
  const active = isActive(path, item);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      data-tour={item.href}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(ROW, active && "bg-accent text-foreground hover:bg-accent before:bg-primary font-semibold before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full")}
    >
      <Icon className={cn("size-5 shrink-0", active && "text-primary")} aria-hidden />
      <span className="nav-label">{item.label}</span>
    </Link>
  );
}

function TabLink({ item, path }: { item: Item; path: string }) {
  const active = isActive(path, item);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      data-tour={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-1 text-xs",
        active ? "text-primary font-semibold underline underline-offset-4" : "text-muted-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {item.label}
    </Link>
  );
}

const WIDTH_KEY = "ithuru-nav";

function toggleWidth() {
  const root = document.documentElement;
  const now = root.dataset.nav ?? (window.matchMedia("(min-width: 64rem)").matches ? "expanded" : "collapsed");
  root.dataset.nav = now === "expanded" ? "collapsed" : "expanded";
  localStorage.setItem(WIDTH_KEY, root.dataset.nav);
}

export function Nav({ user }: { user: { name: string; email: string } }) {
  const path = usePathname();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const saved = localStorage.getItem(WIDTH_KEY);
    if (saved) document.documentElement.dataset.nav = saved;
  }, []);

  return (
    <nav
      aria-label="Main"
      className="bg-card fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:flex md:w-(--nav-width) md:flex-col md:gap-4 md:overflow-y-auto md:border-t-0 md:border-r md:p-3"
    >
      <p className="hidden min-h-9 items-center px-2 md:flex">
        <span className="nav-initial">
          <LogoMark />
        </span>
        <span className="nav-label">
          <Logo />
        </span>
      </p>

      <div className="hidden flex-1 content-start gap-4 md:grid">
        {GROUPS.map((group) => (
          <div key={group.title} className="grid gap-1">
            <p id={`nav-${group.title}`} className="nav-label text-subtle-foreground px-3 text-xs font-semibold tracking-wide uppercase">
              {group.title}
            </p>
            <ul aria-labelledby={`nav-${group.title}`} className="grid gap-1">
              {group.items.map((item) => (
                <li key={item.href}>
                  <SideLink item={item} path={path} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="hidden gap-1 border-t pt-3 md:grid">
        <button type="button" className={ROW} title="Switch light or dark theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun className="hidden size-5 shrink-0 dark:block" aria-hidden />
          <Moon className="size-5 shrink-0 dark:hidden" aria-hidden />
          <span className="nav-label">Switch theme</span>
        </button>
        <button type="button" className={ROW} title="Collapse or expand the sidebar" onClick={toggleWidth}>
          <PanelLeft className="size-5 shrink-0" aria-hidden />
          <span className="nav-label">Collapse sidebar</span>
        </button>
        <Link href="/settings" className={cn(ROW, "min-h-12")} title={user.email}>
          <span aria-hidden className="bg-accent text-foreground -mx-1.5 grid size-8 shrink-0 place-items-center rounded-full font-semibold">
            {user.name.trim().charAt(0).toUpperCase()}
          </span>
          <span className="nav-label min-w-0 flex-1 pl-1.5">
            <span className="text-foreground block truncate">{user.name}</span>
            <span className="block truncate text-xs">{user.email}</span>
          </span>
        </Link>
      </div>

      <ul className="grid grid-cols-5 md:hidden">
        {MOBILE.slice(0, 2).map((item) => (
          <li key={item.href}>
            <TabLink item={item} path={path} />
          </li>
        ))}
        <li>
          <button type="button" data-tour="add" onClick={openQuickAdd} className="text-primary flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs font-semibold">
            <span className="bg-primary text-primary-foreground -mt-5 rounded-full p-3 shadow-lg">
              <Plus className="size-6" aria-hidden />
            </span>
            Add
          </button>
        </li>
        {MOBILE.slice(2).map((item) => (
          <li key={item.href}>
            <TabLink item={item} path={path} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
