import Link from "next/link";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

/** The dark frame around every page a visitor can see without signing in. */
export function PublicShell({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      data-public
      className={cn(
        "dark bg-background text-foreground min-h-dvh overflow-x-clip pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Wordmark() {
  // No prefetch: "/" shows a different page once someone signs in, so it must not be cached early.
  return (
    <Link href="/" prefetch={false} className="inline-flex min-h-10 items-center justify-self-start rounded">
      <Logo />
    </Link>
  );
}
