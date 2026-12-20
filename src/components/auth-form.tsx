"use client";

import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { Field } from "@/components/field";
import { GoogleIcon } from "@/components/google-icon";
import { PasswordInput } from "@/components/password-input";
import { PublicShell, Wordmark } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authError, firebaseAuth, googlePopup, usePrepareGoogle } from "@/lib/firebase";

type Mode = "sign-in" | "sign-up" | "forgot";

const COPY: Record<Mode, { title: string; submit: string }> = {
  "sign-in": { title: "Sign in", submit: "Sign in" },
  "sign-up": { title: "Create your account", submit: "Create account" },
  forgot: { title: "Reset your password", submit: "Send reset link" },
};

const BENEFITS = ["Cash, bank and savings added up", "Add an entry by typing one line", "Install it on your phone and add entries offline"];

type Errors = Partial<Record<"name" | "email" | "password", string>>;

const INPUT = "h-11 md:text-base";

function check(mode: Mode, form: HTMLFormElement): Errors {
  const data = new FormData(form);
  const password = String(data.get("password") ?? "");
  const errors: Errors = {};
  if (mode === "sign-up" && !String(data.get("name") ?? "").trim()) errors.name = "Enter your name.";
  const email = form.elements.namedItem("email") as HTMLInputElement;
  if (!email.value) errors.email = "Enter your email address.";
  else if (!email.validity.valid) errors.email = "Enter a valid email address.";
  if (mode !== "forgot" && !password) errors.password = "Enter your password.";
  else if (mode === "sign-up" && password.length < 10) errors.password = "Use at least 10 characters.";
  return errors;
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  usePrepareGoogle();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  /** Runs a Firebase sign-in, then swaps its token for our session cookie. */
  async function enter(how: "email" | "google", signIn: () => Promise<User>) {
    setPending(how);
    setError("");
    try {
      const user = await signIn();
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: await user.getIdToken(true) }),
      });
      await signOut(firebaseAuth());
      if (!response.ok) throw new Error("session");
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(authError(e));
      setPending(null);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = check(mode, event.currentTarget);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return (event.currentTarget.elements.namedItem(first) as HTMLInputElement).focus();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    if (mode === "forgot") {
      setPending("email");
      setError("");
      try {
        await sendPasswordResetEmail(firebaseAuth(), email);
        setMessage("If that email has an account, a reset link is on its way.");
      } catch (e) {
        setError(authError(e));
      }
      return setPending(null);
    }
    await enter("email", async () => {
      if (mode === "sign-in") return (await signInWithEmailAndPassword(firebaseAuth(), email, password)).user;
      const { user } = await createUserWithEmailAndPassword(firebaseAuth(), email, password);
      await updateProfile(user, { displayName: String(data.get("name") ?? "") });
      return user;
    });
  }

  return (
    <PublicShell className="grid lg:grid-cols-2">
      <main className="glow grid content-center px-4 py-10 md:px-8">
        <div className="mx-auto grid w-full max-w-sm gap-6">
          <div className="grid gap-2">
            <Wordmark />
            <h1 className="font-display text-h1">{COPY[mode].title}</h1>
          </div>
          {/* method="post" so a submit before the script loads never puts the password in the address. */}
          <form
            method="post"
            noValidate
            onSubmit={submit}
            // A field's message goes as soon as the person starts to fix it.
            onInput={(e) => setErrors({ ...errors, [(e.target as HTMLInputElement).name]: undefined })}
            className="grid gap-4"
          >
            {mode === "sign-up" && (
              <Field label="Name" name="name" error={errors.name}>
                <Input id="name" name="name" autoComplete="name" required className={INPUT} />
              </Field>
            )}
            <Field label="Email" name="email" error={errors.email}>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required className={INPUT} />
            </Field>
            {mode !== "forgot" && (
              <Field label="Password" name="password" error={errors.password} hint={mode === "sign-in" ? undefined : "At least 10 characters"}>
                <PasswordInput
                  id="password"
                  name="password"
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  required
                  className={INPUT}
                />
              </Field>
            )}
            {error && (
              <p role="alert" className="text-destructive text-sm">
                Error: {error}
              </p>
            )}
            {message && <p role="status">{message}</p>}
            <Button type="submit" size="lg" className="h-11" loading={pending === "email"} disabled={pending !== null}>
              {pending === "email" ? "Please wait…" : COPY[mode].submit}
            </Button>
          </form>
          {mode !== "forgot" && (
            <>
              <p className="text-muted-foreground before:bg-border after:bg-border flex items-center gap-3 text-sm before:h-px before:flex-1 after:h-px after:flex-1">
                or
              </p>
              <Button
                variant="outline"
                size="lg"
                className="h-11"
                loading={pending === "google"}
                disabled={pending !== null}
                onClick={() => enter("google", async () => (await googlePopup()).user)}
              >
                {pending !== "google" && <GoogleIcon />}
                Sign in with Google
              </Button>
            </>
          )}
          <p className="flex flex-wrap gap-4 text-sm">
            {mode === "sign-in" ? (
              <>
                <Link className="text-link" href="/sign-up">
                  Create an account
                </Link>
                <Link className="text-link" href="/forgot-password">
                  Forgot password?
                </Link>
              </>
            ) : (
              <Link className="text-link" href="/sign-in">
                Back to sign in
              </Link>
            )}
          </p>
        </div>
      </main>
      <aside aria-label="About Ithuru" className="bg-card glow hidden content-center border-l px-12 py-10 lg:grid">
        <div className="mx-auto grid max-w-md gap-6">
          <p className="font-display text-display">All your money, one clear total.</p>
          <ul className="grid gap-3">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-3">
                <Check aria-hidden className="text-primary mt-1 size-4 shrink-0" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </PublicShell>
  );
}
