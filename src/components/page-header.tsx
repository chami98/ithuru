import Link from "next/link";
import { ActionMenu, type MenuItem } from "@/components/action-menu";

/** The top of every page: where you are, then the one main thing to do there. */
export function PageHeader({
  title,
  description,
  back,
  action,
  menu = [],
}: {
  title: string;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  action?: React.ReactNode;
  menu?: MenuItem[];
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="grid min-w-0 gap-1">
        {back && (
          <Link href={back.href} className="text-link justify-self-start text-sm">
            {back.label}
          </Link>
        )}
        <h1 className="font-display text-h1 break-words">{title}</h1>
        {description && <div className="text-muted-foreground max-w-form text-sm">{description}</div>}
      </div>
      {(action || menu.length > 0) && (
        <div className="flex items-center gap-2">
          {menu.length > 0 && <ActionMenu items={menu} />}
          {action}
        </div>
      )}
    </header>
  );
}
