/**
 * Applies new migrations to the live database and nothing else: no new password, no new secret.
 * Reads SUPABASE_URL from .env.supabase. Nothing secret is printed.
 */
import { config } from "dotenv";
import { migrate } from "../src/db/migrate";

const file = config({ path: ".env.supabase", processEnv: {} }).parsed ?? {};
if (!file.SUPABASE_URL) throw new Error("Put SUPABASE_URL=<session pooler connection string> in .env.supabase");
const url = new URL(file.SUPABASE_URL);
if (!url.hostname.endsWith(".pooler.supabase.com")) throw new Error("Use the Session pooler string");
// Encrypted, without checking the pooler's private certificate authority.
url.search = "?sslmode=require&uselibpqcompat=true";
await migrate(url.href);
console.log("Live database is up to date.");
