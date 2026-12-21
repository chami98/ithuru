import { cookies } from "next/headers";
import { FlashToast } from "@/components/flash-toast";
import { redirect } from "next/navigation";
import { Toaster } from "sonner";
import { Nav } from "@/components/nav";
import { OfflineSync } from "@/components/offline-sync";
import { QuickAdd } from "@/components/quick-add";
import { quickContext } from "@/server/quick-context";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { settings, user } = await requireUser();
  if (!settings.onboardedAt) redirect("/onboarding");
  const context = await quickContext();
  return (
    <>
      <a href="#main" className="bg-card sr-only z-30 rounded p-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Nav user={{ name: user.name, email: user.email }} />
      <FlashToast value={(await cookies()).get("ithuru_flash")?.value} />
      <QuickAdd context={context} userId={user.id} />
      <Toaster position="top-center" closeButton />
      <main id="main" className="pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[calc(7rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] md:ml-(--nav-width)">
        <div className="max-w-page mx-auto px-4 pt-6 md:px-6 lg:px-8 xl:px-10">
          <OfflineSync userId={user.id} timezone={settings.timezone} context={context} />
          {children}
        </div>
      </main>
    </>
  );
}
