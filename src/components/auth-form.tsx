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
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authError, firebaseAuth, googlePopup } from "@/lib/firebase";

type Mode = "sign-in" | "sign-up" | "forgot";

const COPY: Record<Mode, { title: string; submit: string }> = {
  "sign-in": { title: "Sign in", submit: "Sign in" },
  "sign-up": { title: "Create your account", submit: "Create account" },
  forgot: { title: "Reset your password", submit: "Send reset link" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  /** Runs a Firebase sign-in, then swaps its token for our session cookie. */
  async function enter(signIn: () => Promise<User>) {
    setPending(true);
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
      setPending(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    if (mode === "forgot") {
      setPending(true);
      setError("");
      try {
        await sendPasswordResetEmail(firebaseAuth(), email);
        setMessage("If that email has an account, a reset link is on its way.");
      } catch (e) {
        setError(authError(e));
      }
      return setPending(false);
    }
    await enter(async () => {
      if (mode === "sign-in") return (await signInWithEmailAndPassword(firebaseAuth(), email, password)).user;
      const { user } = await createUserWithEmailAndPassword(firebaseAuth(), email, password);
      await updateProfile(user, { displayName: String(data.get("name") ?? "") });
      return user;
    });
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
        <Field label="Email" name="email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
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
      {mode !== "forgot" && (
        <Button variant="outline" size="lg" disabled={pending} onClick={() => enter(async () => (await googlePopup()).user)}>
          Sign in with Google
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
