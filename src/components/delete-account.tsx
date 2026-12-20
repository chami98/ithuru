"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useState, useTransition } from "react";
import { deleteAccount } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authError, firebaseAuth, googlePopup, usePrepareGoogle } from "@/lib/firebase";
import { clearContext } from "@/lib/offline-queue";

export function DeleteAccount({ email }: { email: string }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  usePrepareGoogle();

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const confirm = String(data.get("confirm") ?? "");
        const password = String(data.get("password") ?? "");
        start(async () => {
          setError("");
          if (confirm.trim().toLowerCase() !== email.toLowerCase()) return setError("Type your email address exactly to confirm");
          try {
            const { user } = password ? await signInWithEmailAndPassword(firebaseAuth(), email, password) : await googlePopup();
            const result = await deleteAccount(confirm, await user.getIdToken(true));
            await signOut(firebaseAuth());
            if (result.error) return setError(result.error);
            clearContext();
            window.location.replace("/sign-up");
          } catch (cause) {
            setError(authError(cause));
          }
        });
      }}
    >
      <label className="grid gap-1 text-sm">
        Type {email} to confirm
        <Input name="confirm" autoComplete="off" required />
      </label>
      <label className="grid gap-1 text-sm">
        Password (leave empty if you use Google, and you will be asked to sign in)
        <Input name="password" type="password" autoComplete="current-password" />
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          Error: {error}
        </p>
      )}
      <Button type="submit" variant="outline" className="justify-self-start" loading={pending}>
        Delete everything
      </Button>
    </form>
  );
}
