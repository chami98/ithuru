import { ChartColumn, PencilLine, Target, Wallet } from "lucide-react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { HomePreview } from "@/components/home-preview";
import { PublicShell, Wordmark } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";

// Visitors reach this at "/" (see src/proxy.ts).
const TITLE = "Ithuru · All your money, one clear total";
const DESCRIPTION =
  "A personal finance app for Sri Lanka. Add up your cash, bank and savings, record spending in one line, and plan budgets, bills and goals.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Ithuru", url: "/", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: BRAND.night };

const FEATURES = [
  {
    icon: Wallet,
    title: "Every account, added up",
    text: "Cash, bank and savings in one total. What you owe on cards and loans is shown separately.",
  },
  {
    icon: PencilLine,
    title: "Add it in one line",
    text: "Type “450 lunch cash”. Or import a CSV or Excel (.xlsx) file, or paste a bank message and check the draft.",
  },
  {
    icon: Target,
    title: "Plan the month",
    text: "Set budgets and see your pace, keep track of bills and salary, and save towards goals.",
  },
  { icon: ChartColumn, title: "See where it went", text: "Reports by category and a review of last month." },
];

const STEPS = [
  { title: "Add your accounts", text: "Cash, bank, savings or cards, with what’s in them today." },
  { title: "Record what moves", text: "Type it, import it or paste it, even when you’re offline." },
  { title: "Check your total", text: "Open Ithuru and see what you have and what’s due." },
];

const WRAP = "max-w-page mx-auto w-full px-4 md:px-6 lg:px-8";

function GetStarted() {
  return (
    <Button asChild size="lg" className="h-11">
      <Link href="/sign-up">Get started</Link>
    </Button>
  );
}

export default function LandingPage() {
  return (
    <PublicShell>
      <a href="#main" className="bg-card sr-only z-30 rounded p-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <div className="glow">
        <header className={`${WRAP} flex items-center justify-between gap-3 py-4`}>
          <Wordmark />
          <nav aria-label="Account" className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/sign-up">Get started</Link>
            </Button>
          </nav>
        </header>

        <main id="main">
          <section aria-labelledby="hero-title" className={`${WRAP} grid items-center gap-12 py-12 md:py-20 lg:grid-cols-2`}>
            <div className="grid justify-items-start gap-6">
              <h1 id="hero-title" className="font-display text-display lg:text-hero text-balance">
                All your money, one clear total.
              </h1>
              <p className="text-muted-foreground text-h3 max-w-xl">
                A personal finance app for Sri Lanka that adds up your cash, bank and savings, and shows where it goes.
              </p>
              <div className="flex flex-wrap gap-3">
                <GetStarted />
                <Button asChild size="lg" variant="outline" className="h-11">
                  <Link href="/sign-in">Sign in</Link>
                </Button>
              </div>
            </div>
            <div className="mx-auto w-full max-w-md">
              <HomePreview />
            </div>
          </section>

          <section aria-labelledby="features-title" className={`${WRAP} reveal grid gap-8 py-12 md:py-20`}>
            <h2 id="features-title" className="font-display text-h1">
              What it does
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="bg-card grid content-start gap-3 rounded-xl border p-5">
                  <span aria-hidden className="bg-accent text-primary grid size-10 place-items-center rounded-lg">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-display text-h3">{title}</h3>
                  <p className="text-muted-foreground">{text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="steps-title" className={`${WRAP} reveal grid gap-8 py-12 md:py-20`}>
            <h2 id="steps-title" className="font-display text-h1">
              How it works
            </h2>
            <ol className="grid gap-8 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="grid content-start gap-2 border-t pt-5">
                  <span aria-hidden className="font-display text-primary text-h2">
                    {i + 1}
                  </span>
                  <h3 className="font-display text-h3">{step.title}</h3>
                  <p className="text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="closing-title" className={`${WRAP} reveal py-12 md:py-20`}>
            <div className="bg-card glow grid justify-items-center gap-4 rounded-xl border px-5 py-12 text-center">
              <h2 id="closing-title" className="font-display text-display">
                Find out what’s left.
              </h2>
              <p className="text-muted-foreground">
                <i lang="si-Latn">Ithuru</i> (<span lang="si">ඉතුරු</span>) means “what’s left over”.
              </p>
              <GetStarted />
            </div>
          </section>
        </main>
      </div>

      <footer className="border-t">
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-4 py-8 text-sm`}>
          <Wordmark />
          <p className="text-muted-foreground">Export your data or delete your account at any time.</p>
          <nav aria-label="Footer" className="flex gap-4">
            <Link href="/sign-in" className="text-link">
              Sign in
            </Link>
            <Link href="/sign-up" className="text-link">
              Create account
            </Link>
          </nav>
        </div>
      </footer>
    </PublicShell>
  );
}
