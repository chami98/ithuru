import Link from "next/link";

export function HomeSection({ title, href, more, children }: { title: string; href: string; more: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 content-start gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-h3">{title}</h2>
        <Link href={href} className="text-link text-sm">
          {more}
        </Link>
      </div>
      <div className="bg-card divide-y overflow-hidden rounded-xl border">{children}</div>
    </section>
  );
}
