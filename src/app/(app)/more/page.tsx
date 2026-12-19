import { PageHeader } from "@/components/page-header";
import Link from "next/link";

export const metadata = { title: "More" };

const LINKS = [
  ["/accounts", "Accounts"],
  ["/goals", "Goals"],
  ["/bills", "Bills"],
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
    <div className="max-w-form mx-auto grid w-full gap-5">
      <PageHeader title="More" />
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
