import { Inbox, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** What a page shows before it has anything: why it matters, one thing to do, maybe another way in. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  body,
  href,
  action,
  secondary,
}: {
  icon?: LucideIcon;
  title: string;
  body: React.ReactNode;
  href: string;
  action: string;
  secondary?: { href: string; label: string };
}) {
  return (
    <div className="bg-card grid justify-items-center gap-3 rounded-xl px-6 py-12 text-center">
      <span aria-hidden className="bg-accent text-primary grid size-12 place-items-center rounded-full">
        <Icon className="size-6" />
      </span>
      <h2 className="font-display text-h3">{title}</h2>
      <p className="text-muted-foreground max-w-md">{body}</p>
      <Button asChild size="lg">
        <Link href={href}>{action}</Link>
      </Button>
      {secondary && (
        <Link href={secondary.href} className="text-link text-sm">
          {secondary.label}
        </Link>
      )}
    </div>
  );
}
