import "server-only";
import { accountsRepo } from "./accounts";
import { budgetsRepo } from "./budgets";
import { captureRepo } from "./capture";
import { goalsRepo } from "./goals";
import { recurringRepo } from "./recurring";
import { reportsRepo } from "./reports";
import { categoriesRepo } from "./categories";
import { dataRepo } from "./data";
import { libraryRepo } from "./library";
import { transactionsRepo } from "./transactions";
import { settingsRepo } from "./settings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reposFor(userId: string) {
  if (!UUID.test(userId)) throw new Error("A signed-in user is required");
  return {
    accounts: accountsRepo(userId),
    budgets: budgetsRepo(userId),
    capture: captureRepo(userId),
    goals: goalsRepo(userId),
    recurring: recurringRepo(userId),
    reports: reportsRepo(userId),
    categories: categoriesRepo(userId),
    data: dataRepo(userId),
    library: libraryRepo(userId),
    settings: settingsRepo(userId),
    transactions: transactionsRepo(userId),
  };
}
export const isUuid = (value: string) => UUID.test(value);
