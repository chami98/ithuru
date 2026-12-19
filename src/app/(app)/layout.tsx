import { redirect } from "next/navigation";
import { Toaster } from "sonner";
import { Nav } from "@/components/nav";
import { QuickAdd } from "@/components/quick-add";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { settings, repos, today } = await requireUser();
  if (!settings.onboardedAt) redirect("/welcome");
  const [accounts, categories, memory, lastAccountId] = await Promise.all([
    repos.accounts.list(today),
    repos.categories.list(),
    repos.transactions.memory(),
    repos.transactions.lastAccountId(),
  ]);
  const context = {
    today,
    defaultAccountId: lastAccountId,
    accounts: accounts.map(({ id, name, aliases, currency, type }) => ({ id, name, aliases, currency, type })),
    categories: categories.map(({ id, parentId, name, kind }) => ({ id, parentId, name, kind })),
    memory: memory.map(({ token, categoryId, accountId, count }) => ({ token, categoryId, accountId, count })),
  };
  return (
    <>
      <a href="#main" className="bg-card sr-only z-30 rounded p-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Nav />
      <QuickAdd context={context} />
      <Toaster position="top-center" closeButton />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-6 pb-28 md:ml-56 md:px-8 md:pb-8 lg:mx-auto lg:pl-8">
        {children}
      </main>
    </>
  );
}
