import "server-only";
import { sql } from "drizzle-orm";
import { db, type Tx } from "@/db/client";

/**
 * The only way into user data. Runs in one database transaction with app.user_id set,
 * which row-level security checks on every statement.
 */
export function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return fn(tx);
  });
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
  }
}
