"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";

const COPY: Record<Mode, { title: string; submit: string }> = {
  "sign-in": { title: "Sign in", submit: "Sign in" },
  "sign-up": { title: "Create your account", submit: "Create account" },
  forgot: { title: "Reset your password", submit: "Send reset link" },
  reset: { title: "Choose a new password", submit: "Save password" },
};

export function AuthForm({ mode, google = false, token = "" }: { mode: Mode; google?: boolean; token?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    setPending(true);
    setError("");
    const result =
      mode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : mode === "sign-up"
          ? await authClient.signUp.email({ email, password, name: String(data.get("name") ?? "") })
          : mode === "forgot"
            ? await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })
            : await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (result.error) return setError(result.error.message ?? "Something went wrong. Try again.");
    if (mode === "forgot") return setMessage("If that email has an account, a reset link is on its way.");
    router.push(mode === "reset" ? "/sign-in" : "/");
    router.refresh();
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4 py-10">
      <div>
        <p className="font-display text-primary text-2xl">Ithuru</p>
        <h1 className="font-display text-3xl">{COPY[mode].title}</h1>
      </div>
      <form onSubmit={submit} className="grid gap-4">
        {mode === "sign-up" && (
          <Field label="Name" name="name">
            <Input id="name" name="name" autoComplete="name" required />
          </Field>
        )}
        {mode !== "reset" && (
          <Field label="Email" name="email">
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </Field>
        )}
        {mode !== "forgot" && (
          <Field label="Password" name="password" hint={mode === "sign-in" ? undefined : "At least 10 characters"}>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              minLength={mode === "sign-in" ? undefined : 10}
              required
            />
          </Field>
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            Error: {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Please wait…" : COPY[mode].submit}
        </Button>
      </form>
      {google && (
        <Button variant="outline" size="lg" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}>
          Continue with Google
        </Button>
      )}
      <p className="flex flex-wrap gap-4 text-sm">
        {mode === "sign-in" ? (
          <>
            <Link className="text-primary underline underline-offset-4" href="/sign-up">
              Create an account
            </Link>
            <Link className="text-primary underline underline-offset-4" href="/forgot-password">
              Forgot password?
            </Link>
          </>
        ) : (
          <Link className="text-primary underline underline-offset-4" href="/sign-in">
            Back to sign in
          </Link>
        )}
      </p>
    </main>
  );
}
