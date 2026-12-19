import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { settings } = await requireUser();
  if (!settings.onboardedAt) redirect("/welcome");
  return (
    <>
      <a href="#main" className="bg-card sr-only z-30 rounded p-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Nav />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-6 pb-24 md:ml-56 md:px-8 md:pb-8 lg:mx-auto lg:pl-8">
        {children}
      </main>
    </>
  );
}
