import Link from "next/link";
import { Button } from "@/components/ui/button";

export function EmptyState({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <div className="bg-card grid justify-items-center gap-3 rounded-xl border border-dashed p-8 text-center">
      <h2 className="font-display text-xl">{title}</h2>
      <p className="text-muted-foreground max-w-sm">{body}</p>
      <Button asChild size="lg">
        <Link href={href}>{action}</Link>
      </Button>
    </div>
  );
}
