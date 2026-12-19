import "server-only";
import { accountsRepo } from "./accounts";
import { categoriesRepo } from "./categories";
import { libraryRepo } from "./library";
import { transactionsRepo } from "./transactions";
import { settingsRepo } from "./settings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reposFor(userId: string) {
  if (!UUID.test(userId)) throw new Error("A signed-in user is required");
  return {
    accounts: accountsRepo(userId),
    categories: categoriesRepo(userId),
    library: libraryRepo(userId),
    settings: settingsRepo(userId),
    transactions: transactionsRepo(userId),
  };
}
export const isUuid = (value: string) => UUID.test(value);
