"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";

export type MenuItem = { href: string; label: string; download?: boolean };

export function ActionMenu({ items }: { items: MenuItem[] }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" size="icon-lg" aria-label="More actions">
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="bg-popover z-40 min-w-48 rounded-lg border p-1 shadow-lg">
          {items.map((item) => (
            <DropdownMenu.Item key={item.href} asChild>
              {item.download ? (
                <a href={item.href} className="data-highlighted:bg-accent flex min-h-10 items-center rounded-md px-3 text-sm outline-none">
                  {item.label}
                </a>
              ) : (
                <Link href={item.href} className="data-highlighted:bg-accent flex min-h-10 items-center rounded-md px-3 text-sm outline-none">
                  {item.label}
                </Link>
              )}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
