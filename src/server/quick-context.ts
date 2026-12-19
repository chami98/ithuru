import "server-only";
import { cache } from "react";
import type { QuickContext } from "@/domain/quick-add";
import { requireUser } from "./session";

/** What quick add and the message reader need to make sense of text in the browser. */
export const quickContext = cache(async (): Promise<QuickContext> => {
  const { repos, today } = await requireUser();
  const [accounts, categories, memory, rules, lastAccountId] = await Promise.all([
    repos.accounts.list(today),
    repos.categories.list(),
    repos.transactions.memory(),
    repos.capture.rules(),
    repos.transactions.lastAccountId(),
  ]);
  return {
    today,
    defaultAccountId: lastAccountId,
    accounts: accounts.map(({ id, name, aliases, currency, type }) => ({ id, name, aliases, currency, type })),
    categories: categories.map(({ id, parentId, name, kind }) => ({ id, parentId, name, kind })),
    memory: memory.map(({ token, categoryId, accountId, count }) => ({ token, categoryId, accountId, count })),
    rules: rules.map(({ contains, categoryId, payee, tag, priority }) => ({ contains, categoryId, payee, tag, priority })),
  };
});
