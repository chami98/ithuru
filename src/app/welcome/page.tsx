import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { SettingsForm } from "@/components/settings-form";
import { timezoneOptions } from "@/lib/timezones";
import { requireUser } from "@/server/session";
import { completeWelcome } from "../(app)/settings/actions";

export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const { settings } = await requireUser();
  if (settings.onboardedAt) redirect("/");
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-10">
      <Logo />
      <div>
        <h1 className="font-display text-h1">Welcome to Ithuru</h1>
        <p className="text-muted-foreground">Three things to check. You can change them later.</p>
      </div>
      <SettingsForm
        action={completeWelcome}
        submitLabel="Continue"
        timezones={timezoneOptions(settings.timezone)}
        initial={{
          baseCurrency: settings.baseCurrency,
          timezone: settings.timezone,
          monthStartDay: String(settings.monthStartDay),
        }}
      />
    </main>
  );
}
