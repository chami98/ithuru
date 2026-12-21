import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { SignOutButton, ThemePicker } from "@/components/account-controls";
import { SettingsForm } from "@/components/settings-form";
import { timezoneOptions } from "@/lib/timezones";
import { requireUser } from "@/server/session";
import { DeleteAccount } from "@/components/delete-account";
import { DataForm } from "@/components/data-form";
import { formatRate } from "@/domain/currency";
import { CURRENCY_CODES } from "@/domain/money";
import { Button } from "@/components/ui/button";
import { NameForm } from "@/components/name-form";
import { restartTour, saveName, saveRate, saveSettings } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, settings, repos } = await requireUser();
  const rates = await repos.settings.rates();
  return (
    <div className="max-w-form mx-auto grid w-full gap-8">
      <PageHeader title="Settings" />
      <NameForm action={saveName} name={user.name} />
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
        <h2 className="font-display text-h3">Exchange rates</h2>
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
      <section className="grid justify-items-start gap-2">
        <h2 className="font-display text-h3">Product tour</h2>
        <p className="text-muted-foreground text-sm">A short walk through the Home screen and the menu.</p>
        <form action={restartTour}>
          <Button type="submit" variant="outline">
            Take the tour
          </Button>
        </form>
      </section>
      <Link href="/settings/categories" className="text-link justify-self-start">
        Categories, tags and templates
      </Link>
      <Link href="/settings/rules" className="text-link justify-self-start">
        Rules
      </Link>
      <section className="grid justify-items-start gap-2">
        <h2 className="font-display text-h3">Your data</h2>
        <a href="/api/export/all" className="text-link">
          Download everything (JSON)
        </a>
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-h3">Delete account</h2>
        <p className="text-muted-foreground text-sm">
          Removes your sign-in, transactions, receipts and plans. This cannot be undone, so download your data first.
        </p>
        <details>
          <summary className="text-destructive min-h-8 pointer-coarse:min-h-10 cursor-pointer text-sm font-medium">I want to delete my account</summary>
          <div className="mt-3">
            <DeleteAccount email={user.email} />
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
