import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { v7 as uuidv7 } from "uuid";
import { db } from "@/db/client";
import * as schema from "@/db/schema";

const { GOOGLE_CLIENT_ID: googleId, GOOGLE_CLIENT_SECRET: googleSecret } = process.env;
export const googleEnabled = Boolean(googleId && googleSecret);

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  // On by default in production; the browser tests sign up many users at once.
  rateLimit: { enabled: process.env.E2E_NO_RATE_LIMIT === "1" ? false : undefined },
  advanced: { database: { generateId: () => uuidv7() } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    // No mail provider yet: the link is printed to the server log (see README).
    sendResetPassword: async ({ user, url }) => {
      console.log(`[auth] Password reset for ${user.email}: ${url}`);
    },
  },
  socialProviders: googleEnabled ? { google: { clientId: googleId!, clientSecret: googleSecret! } } : {},
  plugins: [nextCookies()],
});
