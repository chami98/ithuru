import Link from "next/link";

export const metadata = { title: "More" };

const LINKS = [
  ["/accounts", "Accounts"],
  ["/reports", "Reports"],
  ["/import", "Import a file"],
  ["/inbox", "Paste a bank message"],
  ["/settings/rules", "Rules"],
  ["/transactions/duplicates", "Find duplicates"],
  ["/settings", "Settings"],
  ["/settings/categories", "Categories, tags and templates"],
];

export default function MorePage() {
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">More</h1>
      <ul className="bg-card divide-y rounded-xl border">
        {LINKS.map(([href, label]) => (
          <li key={href}>
            <Link href={href!} className="hover:bg-muted flex min-h-12 items-center justify-between px-4">
              {label} <span aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
