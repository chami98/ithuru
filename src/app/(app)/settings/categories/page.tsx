import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { sortedByLabel } from "@/domain/categories";
import { requireUser } from "@/server/session";
import { addCategory, removeTag, removeTemplate, renameCategory, setCategoryArchived } from "./actions";

export const metadata = { title: "Categories and tags" };

export default async function CategoriesPage() {
  const { repos } = await requireUser();
  const [all, tags, templates] = await Promise.all([
    repos.categories.list({ includeArchived: true }),
    repos.library.tags(),
    repos.library.templates(),
  ]);
  const active = all.filter((c) => !c.archivedAt);

  return (
    <div className="max-w-form mx-auto grid w-full gap-8">
      <PageHeader title="Categories and tags" back={{ href: "/settings", label: "Settings" }} />

      <form action={addCategory} className="bg-card grid gap-3 rounded-xl border p-4">
        <h2 className="font-display text-h3">New category</h2>
        <label className="grid gap-1 text-sm">
          Name
          <Input name="name" required maxLength={40} />
        </label>
        <label className="grid gap-1 text-sm">
          Kind
          <NativeSelect name="kind">
            <NativeSelectOption value="expense">Expense</NativeSelectOption>
            <NativeSelectOption value="income">Income</NativeSelectOption>
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">
          Inside (optional, takes the parent’s kind)
          <NativeSelect name="parentId">
            <NativeSelectOption value="">Top level</NativeSelectOption>
            {[...sortedByLabel(active, "expense"), ...sortedByLabel(active, "income")].map((c) => (
              <NativeSelectOption key={c.id} value={c.id}>
                {c.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Button type="submit" className="justify-self-start">
          Add category
        </Button>
      </form>

      {(["expense", "income"] as const).map((kind) => (
        <section key={kind} className="grid gap-2">
          <h2 className="font-display text-h3 capitalize">{kind}</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {sortedByLabel(all, kind).map(({ id, label }) => {
              const category = all.find((c) => c.id === id)!;
              return (
                <li key={id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <details className="min-w-0 flex-1">
                    <summary className="min-h-8 pointer-coarse:min-h-10 cursor-pointer">
                      {label}
                      {category.archivedAt && <span className="text-muted-foreground"> (archived)</span>}
                    </summary>
                    <div className="flex flex-wrap gap-2 py-2">
                      <form action={renameCategory.bind(null, id)} className="flex gap-2">
                        <Input name="name" defaultValue={category.name} aria-label={`New name for ${label}`} required maxLength={40} />
                        <Button type="submit" variant="outline">
                          Rename
                        </Button>
                      </form>
                      <form action={setCategoryArchived.bind(null, id, !category.archivedAt)}>
                        <Button type="submit" variant="ghost">
                          {category.archivedAt ? "Restore" : "Archive"}
                        </Button>
                      </form>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {(
        [
          ["Tags", tags, removeTag, "Tags appear here once you add them to a transaction."],
          ["Templates", templates, removeTemplate, "Open a transaction and choose Save as template."],
        ] as const
      ).map(([title, items, remove, hint]) => (
        <section key={title} className="grid gap-2">
          <h2 className="font-display text-h3">{title}</h2>
          {items.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {hint}{" "}
              <Link href="/transactions" className="text-link">
                Go to transactions
              </Link>
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {items.map((item) => (
                <li key={item.id} className="bg-card flex items-center rounded-md border pl-3">
                  <span className="text-sm">{item.name}</span>
                  <form action={remove.bind(null, item.id)}>
                    <Button type="submit" variant="ghost" size="sm" aria-label={`Delete ${item.name}`}>
                      ✕
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
