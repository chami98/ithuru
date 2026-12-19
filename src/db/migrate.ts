import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as run } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

/** Applies migrations as the owner, then grants the app role access. */
export async function migrate(adminUrl: string) {
  const pool = new pg.Pool({ connectionString: adminUrl, max: 1 });
  try {
    await run(drizzle(pool), { migrationsFolder: "drizzle" });
    await pool.query(`
      GRANT USAGE ON SCHEMA public TO ithuru_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ithuru_app;
    `);
  } finally {
    await pool.end();
  }
}
