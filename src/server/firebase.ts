import "server-only";
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload } from "jose";

const KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const projectId = () => process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!;

/**
 * The local stand-in used by tests issues unsigned tokens. It is honoured only for a
 * loopback address and never on Vercel.
 */
function emulatorUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_URL;
  if (!url || process.env.VERCEL) return null;
  return new URL(url).hostname === "127.0.0.1" ? url : null;
}

export type Identity = { uid: string; email: string; name: string };

/** Checks a Firebase ID token from a sign-in made in the last five minutes. */
export async function verifyIdToken(token: string): Promise<Identity | null> {
  let claims: JWTPayload;
  try {
    const expected = { issuer: `https://securetoken.google.com/${projectId()}`, audience: projectId() };
    if (emulatorUrl()) {
      claims = decodeJwt(token);
      if (claims.iss !== expected.issuer || claims.aud !== expected.audience || (claims.exp ?? 0) * 1000 < Date.now()) return null;
    } else {
      claims = (await jwtVerify(token, KEYS, { ...expected, algorithms: ["RS256"] })).payload;
    }
  } catch {
    return null;
  }
  const signedInAt = Number(claims.auth_time ?? 0) * 1000;
  if (!claims.sub || typeof claims.email !== "string" || Date.now() - signedInAt > 5 * 60_000) return null;
  const name = typeof claims.name === "string" && claims.name ? claims.name : claims.email.split("@")[0]!;
  return { uid: claims.sub, email: claims.email, name: name.slice(0, 120) };
}

/** Removes the sign-in itself. The token proves the person just asked for it. */
export async function deleteFirebaseUser(idToken: string) {
  const base = emulatorUrl() ? `${emulatorUrl()}/identitytoolkit.googleapis.com` : "https://identitytoolkit.googleapis.com";
  const response = await fetch(`${base}/v1/accounts:delete?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!response.ok) console.error(`[auth] Firebase account deletion failed: ${response.status}`);
}
