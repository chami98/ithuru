/**
 * Prepares a new Supabase database and writes the values Vercel needs to vercel.env.
 * Reads SUPABASE_URL from .env.supabase: the "Session pooler" connection string, with its password.
 * Nothing secret is printed.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { config } from "dotenv";
import pg from "pg";
import { migrate } from "../src/db/migrate";

const file = config({ path: ".env.supabase", processEnv: {} }).parsed ?? {};
const app = config({ path: ".env", processEnv: {} }).parsed ?? {};
if (!file.SUPABASE_URL) throw new Error("Put SUPABASE_URL=<session pooler connection string> in .env.supabase");

const admin = new URL(file.SUPABASE_URL);
const [role, ref] = decodeURIComponent(admin.username).split(".");
if (role !== "postgres" || !ref || !admin.hostname.endsWith(".pooler.supabase.com")) {
  throw new Error("Use the Session pooler string (user postgres.<project>, host ending .pooler.supabase.com)");
}
// Encrypted, without checking the pooler's private certificate authority.
admin.search = "?sslmode=require&uselibpqcompat=true";

const password = randomBytes(24).toString("hex");
const client = new pg.Client({ connectionString: admin.href });
await client.connect();
const { rowCount } = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'ithuru_app'");
await client.query(`${rowCount ? "ALTER" : "CREATE"} ROLE ithuru_app LOGIN PASSWORD '${password}'`);
await client.end();
await migrate(admin.href);

const runtime = new URL(admin.href);
runtime.username = `ithuru_app.${ref}`;
runtime.password = password;
runtime.port = "6543"; // Transaction pooler, suited to short-lived serverless functions.

writeFileSync(
  "vercel.env",
  [
    `DATABASE_URL=${runtime.href}`,
    `SESSION_SECRET=${randomBytes(48).toString("base64url")}`,
    ...["API_KEY", "AUTH_DOMAIN", "PROJECT_ID"].map((k) => `NEXT_PUBLIC_FIREBASE_${k}=${app[`NEXT_PUBLIC_FIREBASE_${k}`]}`),
    "",
  ].join("\n"),
  { mode: 0o600 },
);
console.log("Database ready. The values for Vercel are in vercel.env.");
