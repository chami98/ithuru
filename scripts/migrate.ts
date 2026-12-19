import "dotenv/config";
import { migrate } from "../src/db/migrate";

const url = process.env.DATABASE_ADMIN_URL;
if (!url) throw new Error("DATABASE_ADMIN_URL is not set");
await migrate(url);
console.log("Migrations applied.");
