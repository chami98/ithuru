import { v7 as uuidv7 } from "uuid";
import { db } from "@/db/client";
import { user } from "@/db/schema";
import { newAccountSchema } from "@/domain/accounts";
import { reposFor } from "@/server/repos";

export async function newUser() {
  const id = uuidv7();
  await db.insert(user).values({ id, name: "Test", email: `${id}@example.test` });
  return { id, repos: reposFor(id) };
}

export const accountInput = (name: string, openingBalance = "1000", type = "bank") =>
  newAccountSchema.parse({
    name, type, openingBalance, currency: "LKR",
    includeInSafe: true, aliases: "", creditLimit: "", statementDay: "", dueDay: "",
  });

export const TODAY = "2026-12-19";
