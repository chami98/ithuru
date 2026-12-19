import Link from "next/link";
import { SignOutButton, ThemePicker } from "@/components/account-controls";
import { SettingsForm } from "@/components/settings-form";
import { timezoneOptions } from "@/lib/timezones";
import { requireUser } from "@/server/session";
import { saveSettings } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, settings } = await requireUser();
  return (
    <div className="grid gap-8">
      <h1 className="font-display text-3xl">Settings</h1>
      <SettingsForm
        action={saveSettings}
        submitLabel="Save settings"
        timezones={timezoneOptions(settings.timezone)}
        initial={{
          baseCurrency: settings.baseCurrency,
          timezone: settings.timezone,
          monthStartDay: String(settings.monthStartDay),
        }}
      />
      <ThemePicker />
      <Link href="/settings/categories" className="text-primary justify-self-start underline underline-offset-4">
        Categories, tags and templates
      </Link>
      <section className="grid justify-items-start gap-2">
        <p className="text-muted-foreground text-sm">Signed in as {user.email}</p>
        <SignOutButton />
      </section>
    </div>
  );
}
