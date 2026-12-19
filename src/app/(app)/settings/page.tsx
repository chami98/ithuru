import Link from "next/link";
import { SignOutButton, ThemePicker } from "@/components/account-controls";
import { SettingsForm } from "@/components/settings-form";
import { timezoneOptions } from "@/lib/timezones";
import { requireUser } from "@/server/session";
import { DataForm } from "@/components/data-form";
import { formatRate } from "@/domain/currency";
import { CURRENCY_CODES } from "@/domain/money";
import { deleteAccount, saveRate, saveSettings } from "./actions";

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
        <h2 className="font-display text-xl">Your data</h2>
        <a href="/api/export/all" className="text-primary underline underline-offset-4">
          Download everything (JSON)
        </a>
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-xl">Delete account</h2>
        <p className="text-muted-foreground text-sm">
          Removes your sign-in, transactions, receipts and plans. This cannot be undone, so download your data first.
        </p>
        <details>
          <summary className="text-destructive min-h-8 cursor-pointer text-sm font-medium">I want to delete my account</summary>
          <div className="mt-3">
            <DataForm
              action={deleteAccount}
              submitLabel="Delete everything"
              fields={[{ name: "confirm", label: `Type ${user.email} to confirm`, required: true }]}
            />
          </div>
        </details>
      </section>
      <section className="grid justify-items-start gap-2">
        <p className="text-muted-foreground text-sm">Signed in as {user.email}</p>
        <SignOutButton userId={user.id} />
      </section>
    </div>
  );
}
