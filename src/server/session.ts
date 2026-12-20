import "server-only";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { v7 as uuidv7 } from "uuid";
import { db } from "@/db/client";
import { user } from "@/db/schema";
import { todayIn } from "@/domain/dates";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import type { Identity } from "./firebase";
import { reposFor } from "./repos";

const LIFETIME = 14 * 24 * 60 * 60;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
}

/** Finds or creates the person for a verified Firebase sign-in and sets our own cookie. */
export async function startSession(identity: Identity) {
  await db
    .insert(user)
    .values({ id: uuidv7(), firebaseUid: identity.uid, email: identity.email, name: identity.name })
    .onConflictDoUpdate({ target: user.firebaseUid, set: { email: identity.email } });
  const [row] = await db.select().from(user).where(eq(user.firebaseUid, identity.uid));
  const token = await new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(row!.id)
    .setIssuedAt()
    .setExpirationTime(`${LIFETIME}s`)
    .sign(secret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL),
    sameSite: "lax",
    path: "/",
    maxAge: LIFETIME,
  });
}

export const endSession = async () => void (await cookies()).delete(SESSION_COOKIE);

export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  let id: string;
  try {
    id = (await jwtVerify(token, secret(), { algorithms: ["HS256"] })).payload.sub!;
  } catch {
    return null;
  }
  // A deleted account's cookie stops working at once.
  const [row] = await db.select().from(user).where(eq(user.id, id));
  return row ? { user: row } : null;
});

/** Every page and action calls this; there is no other source of the user id. */
export const requireUser = cache(async () => {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const repos = reposFor(session.user.id);
  const settings = await repos.settings.get();
  return { user: session.user, repos, settings, today: todayIn(settings.timezone) };
});
