"use client";

import { getApps, initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInWithPopup,
  type Auth,
} from "firebase/auth";
import { useEffect } from "react";

let auth: Auth | undefined;

/** Firebase only proves who someone is; the session is our own cookie, so nothing is kept here. */
export function firebaseAuth(): Auth {
  if (auth) return auth;
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
  auth = initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  const emulator = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_URL;
  if (emulator) connectAuthEmulator(auth, emulator, { disableWarnings: true });
  return auth;
}

/**
 * Call where there is a Google button. Phone browsers only allow its window straight from a tap, and
 * Firebase loads what it needs for that when it starts, so it has to start before the tap.
 */
export function usePrepareGoogle() {
  useEffect(() => void firebaseAuth(), []);
}

export const googlePopup = () => signInWithPopup(firebaseAuth(), new GoogleAuthProvider());

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "That email and password do not match.",
  "auth/email-already-in-use": "That email already has an account. Sign in instead.",
  "auth/weak-password": "Choose a longer password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/too-many-requests": "Too many attempts. Wait a while and try again.",
  "auth/popup-blocked": "Allow pop-ups for this site, then try again.",
  "auth/unauthorized-domain": "Google sign-in is not set up for this address yet.",
  "auth/network-request-failed": "No connection. Check the network and try again.",
};

/** Empty when the person simply closed the Google window. */
export function authError(error: unknown): string {
  const code = (error as { code?: string }).code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  return MESSAGES[code] ?? "Something went wrong. Try again.";
}
