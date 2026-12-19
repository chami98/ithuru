import Link from "next/link";
import { SignOutButton, ThemePicker } from "@/components/account-controls";
import { SettingsForm } from "@/components/settings-form";
import { timezoneOptions } from "@/lib/timezones";
import { requireUser } from "@/server/session";
import { DataForm } from "@/components/data-form";
import { formatRate } from "@/domain/currency";
import { CURRENCY_CODES } from "@/domain/money";
import { saveRate, saveSettings } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, settings, repos } = await requireUser();
  const rates = await repos.settings.rates();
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
      <section className="grid gap-3">
        <h2 className="font-display text-xl">Exchange rates</h2>
        {Object.keys(rates).length > 0 && (
          <ul className="text-sm">
            {Object.entries(rates).map(([code, rate]) => (
              <li key={code}>
                1 {code} = {formatRate(rate)} {settings.baseCurrency}
              </li>
            ))}
          </ul>
        )}
        <DataForm
          action={saveRate}
          submitLabel="Save rate"
          fields={[
            {
              name: "currency",
              label: "Currency",
              type: "select",
              options: CURRENCY_CODES.filter((c) => c !== settings.baseCurrency).map((c) => ({ value: c, label: c })),
            },
            { name: "rate", label: `One unit is worth, in ${settings.baseCurrency}`, type: "amount", hint: "Leave empty to remove the rate." },
          ]}
        />
      </section>
      <ThemePicker />
      <Link href="/settings/categories" className="text-primary justify-self-start underline underline-offset-4">
        Categories, tags and templates
      </Link>
      <Link href="/settings/rules" className="text-primary justify-self-start underline underline-offset-4">
        Rules
      </Link>
      <section className="grid justify-items-start gap-2">
        <p className="text-muted-foreground text-sm">Signed in as {user.email}</p>
        <SignOutButton />
      </section>
    </div>
  );
}
