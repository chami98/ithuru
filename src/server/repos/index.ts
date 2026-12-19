import "server-only";
import { accountsRepo } from "./accounts";
import { settingsRepo } from "./settings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reposFor(userId: string) {
  if (!UUID.test(userId)) throw new Error("A signed-in user is required");
  return { accounts: accountsRepo(userId), settings: settingsRepo(userId) };
}
export const isUuid = (value: string) => UUID.test(value);
