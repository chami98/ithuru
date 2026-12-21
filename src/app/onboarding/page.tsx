import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import { savedStep } from "@/domain/onboarding";
import { formatMoney } from "@/domain/money";
import { timezoneOptions } from "@/lib/timezones";
import { requireUser } from "@/server/session";

export const metadata = { title: "Set up" };

export default async function OnboardingPage() {
  const { user, settings, repos, today } = await requireUser();
  if (settings.onboardedAt) redirect("/");
  const accounts = await repos.accounts.list(today);
  return (
    <OnboardingWizard
      initialStep={savedStep(settings.onboardingStep)}
      user={{ id: user.id, name: user.name, email: user.email }}
      timezones={timezoneOptions(settings.timezone)}
      settings={{ baseCurrency: settings.baseCurrency, timezone: settings.timezone, monthStartDay: String(settings.monthStartDay) }}
      accounts={accounts.map((a) => ({ type: a.type, name: a.name, balance: formatMoney({ minor: a.balanceMinor, currency: a.currency }) }))}
    />
  );
}
