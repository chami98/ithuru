"use client";

import { ChartColumn, CircleCheck, PencilLine, Target, Wallet, WifiOff } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { finishOnboarding, saveOnboarding, type StepResult } from "@/app/onboarding/actions";
import { SignOutButton } from "@/components/account-controls";
import { Field } from "@/components/field";
import { Logo } from "@/components/logo";
import { MoneyInput } from "@/components/money-input";
import { ProgressBar } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { firstName, STARTING_ACCOUNTS, STEPS, type OnboardingStep } from "@/domain/onboarding";
import { CURRENCY_CODES } from "@/domain/money";

const TITLES: Record<OnboardingStep, string> = {
  welcome: "Welcome",
  profile: "Your name",
  preferences: "Money settings",
  accounts: "Your accounts",
  features: "What you can do",
  done: "You’re ready",
};

const FEATURES = [
  { icon: Wallet, title: "One total", text: "Home adds up your cash, bank and savings." },
  { icon: PencilLine, title: "One-line entry", text: "Type “450 lunch cash”, import a file or paste a bank message." },
  { icon: Target, title: "Plans", text: "Budgets, bills and savings goals keep the month on track." },
  { icon: ChartColumn, title: "Reports", text: "See where the money went, month by month." },
  { icon: WifiOff, title: "On your phone", text: "Install it and add entries even without a connection." },
];

type Props = {
  initialStep: OnboardingStep;
  user: { id: string; name: string; email: string };
  timezones: string[];
  settings: { baseCurrency: string; timezone: string; monthStartDay: string };
  accounts: { type: string; name: string; balance: string }[];
};

export function OnboardingWizard({ initialStep, user, timezones, settings, accounts }: Props) {
  const [step, setStep] = useState(initialStep);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const index = STEPS.indexOf(step);

  // Say where we are after each move, but leave focus alone when the page first opens.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  function run(action: () => Promise<StepResult>, next?: OnboardingStep) {
    start(async () => {
      setFailed(false);
      try {
        const result = await action();
        // A full load, so nothing from before setup is kept.
        if (result.finished) return window.location.replace("/");
        setErrors(result.errors ?? {});
        if (!result.errors && next) {
          moved.current = true;
          setStep(next);
        }
      } catch (error) {
        unstable_rethrow(error);
        setFailed(true);
      }
    });
  }

  const forward = STEPS[index + 1]!;
  const back = STEPS[index - 1];
  const go = (next: OnboardingStep) => run(() => saveOnboarding(next, step, null), next);
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(() => saveOnboarding(forward, step, data), forward);
  };

  const buttons = (label: string, { skip = false } = {}) => (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {back && (
        <Button type="button" size="lg" variant="ghost" disabled={pending} onClick={() => go(back)}>
          Back
        </Button>
      )}
      <span className="flex-1" />
      {skip && (
        <Button type="button" size="lg" variant="outline" disabled={pending} onClick={() => go(forward)}>
          Skip for now
        </Button>
      )}
      <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto">
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );

  const missing = STARTING_ACCOUNTS.filter((s) => !accounts.some((a) => a.type === s.type));

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-xl content-start gap-6 px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <SignOutButton userId={user.id} />
      </header>

      <div className="grid gap-2">
        <p className="text-muted-foreground text-sm">
          Step {index + 1} of {STEPS.length}
        </p>
        <ProgressBar percent={Math.round(((index + 1) / STEPS.length) * 100)} label={`Setup: step ${index + 1} of ${STEPS.length}`} />
      </div>

      <main key={step} className="page-enter bg-card grid gap-5 rounded-xl border p-5 md:p-8">
        {step === "done" && <CircleCheck aria-hidden className="text-success size-12" />}
        <h1 ref={heading} tabIndex={-1} className="font-display text-h1 outline-none">
          {step === "welcome" ? `Welcome, ${firstName(user.name)}` : TITLES[step]}
        </h1>
        {failed && (
          <p role="alert" className="text-destructive text-sm">
            Error: that did not save. Check your connection and try again.
          </p>
        )}

        {step === "welcome" && (
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              go(forward);
            }}
            className="grid gap-4"
          >
            <p>Ithuru shows how much money you have across all your accounts, and where it goes.</p>
            <ul className="text-muted-foreground grid list-disc gap-1 pl-5">
              <li>One total for cash, bank and savings</li>
              <li>Add spending by typing a single line</li>
              <li>Budgets, bills and goals when you want them</li>
            </ul>
            <p className="text-muted-foreground text-sm">Setting up takes a few short steps. Your progress is saved.</p>
            {buttons("Get started")}
          </form>
        )}

        {step === "profile" && (
          <form method="post" noValidate onSubmit={submit} className="grid gap-4">
            <Field label="Name" name="name" error={errors.name}>
              <Input id="name" name="name" autoComplete="name" defaultValue={user.name} maxLength={60} />
            </Field>
            <p className="text-muted-foreground text-sm">Signed in as {user.email}.</p>
            {buttons("Continue", { skip: true })}
          </form>
        )}

        {step === "preferences" && (
          <form method="post" noValidate onSubmit={submit} className="grid gap-4">
            <p className="text-muted-foreground">These are filled in for Sri Lanka. You can change them later in Settings.</p>
            <Field label="Main currency" name="baseCurrency" error={errors.baseCurrency}>
              <NativeSelect id="baseCurrency" name="baseCurrency" defaultValue={settings.baseCurrency} className="w-full">
                {CURRENCY_CODES.map((c) => (
                  <NativeSelectOption key={c} value={c}>
                    {c}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Timezone" name="timezone" error={errors.timezone}>
              <NativeSelect id="timezone" name="timezone" defaultValue={settings.timezone} className="w-full">
                {timezones.map((t) => (
                  <NativeSelectOption key={t} value={t}>
                    {t}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Budget month starts on day" name="monthStartDay" hint="Use your payday (1 to 28) so budgets follow your salary." error={errors.monthStartDay}>
              <Input id="monthStartDay" name="monthStartDay" inputMode="numeric" defaultValue={settings.monthStartDay} />
            </Field>
            {buttons("Continue")}
          </form>
        )}

        {step === "accounts" && (
          <form method="post" noValidate onSubmit={submit} className="grid gap-4">
            <p className="text-muted-foreground">
              What is in each one today? Leave empty any you don’t have. Cards, loans and more accounts can be added later.
            </p>
            {accounts.length > 0 && (
              <ul className="divide-y rounded-lg border text-sm">
                {accounts.map((a) => (
                  <li key={a.name} className="flex justify-between gap-3 px-3 py-2">
                    <span>{a.name}</span>
                    <span className="amount">{a.balance}</span>
                  </li>
                ))}
              </ul>
            )}
            {missing.map(({ type, label }) => (
              <div key={type} className="grid gap-3">
                {type === "bank" && (
                  <Field label="Bank name (optional)" name="bankName" error={errors.bankName}>
                    <Input id="bankName" name="bankName" maxLength={60} autoComplete="off" />
                  </Field>
                )}
                <Field label={`${label} balance`} name={type} error={errors[type]}>
                  <MoneyInput id={type} name={type} currency={settings.baseCurrency} placeholder="0.00" />
                </Field>
              </div>
            ))}
            {buttons("Continue", { skip: missing.length > 0 })}
          </form>
        )}

        {step === "features" && (
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              go(forward);
            }}
            className="grid gap-4"
          >
            <ul className="grid gap-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span aria-hidden className="bg-accent text-primary grid size-10 shrink-0 place-items-center rounded-lg">
                    <Icon className="size-5" />
                  </span>
                  <span>
                    <h2 className="font-medium">{title}</h2>
                    <p className="text-muted-foreground text-sm">{text}</p>
                  </span>
                </li>
              ))}
            </ul>
            {buttons("Continue", { skip: true })}
          </form>
        )}

        {step === "done" && (
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              run(finishOnboarding);
            }}
            className="grid gap-4"
          >
            <p>
              {accounts.length > 0
                ? "Your account is ready. Next, try adding something you spent today."
                : "Your account is ready. Add your first account from Home to see your total."}
            </p>
            {buttons("Go to Dashboard")}
          </form>
        )}
      </main>
    </div>
  );
}
