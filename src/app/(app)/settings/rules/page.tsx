import { PageHeader } from "@/components/page-header";
import { DataForm } from "@/components/data-form";
import { Button } from "@/components/ui/button";
import { categoryLabel, sortedByLabel } from "@/domain/categories";
import { requireUser } from "@/server/session";
import { addRule, removeRule } from "./actions";

export const metadata = { title: "Rules" };

export default async function RulesPage() {
  const { repos } = await requireUser();
  const [rules, categories] = await Promise.all([repos.capture.rules(), repos.categories.list()]);
  return (
    <div className="max-w-form mx-auto grid w-full gap-6">
      <PageHeader
        title="Rules"
        back={{ href: "/settings", label: "Settings" }}
        description="Applied to quick add, pasted messages and imports. The matching rule with the lowest number wins."
      />
      {rules.length > 0 && (
        <ul className="bg-card divide-y rounded-xl border">
          {rules.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                <span className="block font-medium">
                  {r.priority}. Contains “{r.contains}”
                </span>
                <span className="text-muted-foreground">
                  {[
                    r.categoryId && `category ${categoryLabel(r.categoryId, categories)}`,
                    r.payee && `payee ${r.payee}`,
                    r.tag && `tag ${r.tag}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <form action={removeRule.bind(null, r.id)}>
                <Button type="submit" variant="ghost" size="sm" aria-label={`Delete rule for ${r.contains}`}>
                  Delete
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <section className="grid gap-3">
        <h2 className="font-display text-h3">{rules.length ? "Add another" : "Add your first rule"}</h2>
        <DataForm
          key={rules.length}
          action={addRule}
          submitLabel="Add rule"
          fields={[
            { name: "contains", label: "When the description contains", required: true },
            {
              name: "categoryId",
              label: "Set category",
              type: "select",
              options: [
                { value: "", label: "Leave as is" },
                ...[...sortedByLabel(categories, "expense"), ...sortedByLabel(categories, "income")].map((c) => ({ value: c.id, label: c.label })),
              ],
            },
            { name: "payee", label: "Rename payee to (optional)" },
            { name: "tag", label: "Add tag (optional)" },
            { name: "priority", label: "Priority", type: "number", value: "100" },
          ]}
        />
      </section>
    </div>
  );
}
