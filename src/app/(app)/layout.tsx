import { redirect } from "next/navigation";
import { Toaster } from "sonner";
import { Nav } from "@/components/nav";
import { OfflineSync } from "@/components/offline-sync";
import { QuickAdd } from "@/components/quick-add";
import { quickContext } from "@/server/quick-context";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { settings, user } = await requireUser();
  if (!settings.onboardedAt) redirect("/welcome");
  const context = await quickContext();
  return (
    <>
      <a href="#main" className="bg-card sr-only z-30 rounded p-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Nav />
      <QuickAdd context={context} userId={user.id} />
      <Toaster position="top-center" closeButton />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-6 pb-28 md:ml-56 md:px-8 md:pb-8 lg:mx-auto lg:pl-8">
        <OfflineSync userId={user.id} timezone={settings.timezone} context={context} />
        {children}
      </main>
    </>
  );
}
