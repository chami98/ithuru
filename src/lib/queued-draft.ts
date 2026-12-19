import { formatMoney, parseAmount } from "@/domain/money";
import type { QuickContext, QuickDraft } from "@/domain/quick-add";
import type { Queued } from "./offline-queue";

/** A quick-add draft in the shape the server accepts later. */
export function draftToQueued(
  id: string,
  userId: string,
  draft: QuickDraft,
  context: QuickContext,
  amount: string,
  chosen: { accountId?: string; categoryId?: string } = {},
): Queued {
  const accountId = chosen.accountId ?? draft.accountId!;
  const categoryId = chosen.categoryId ?? draft.categoryId ?? "";
  const account = context.accounts.find((a) => a.id === accountId);
  const currency = account?.currency ?? draft.currency;
  return {
    id,
    userId,
    tokens: draft.tokens,
    label: `${formatMoney({ minor: parseAmount(amount, currency) ?? 0n, currency })} · ${draft.payee || draft.kind} · ${account?.name ?? ""}`,
    input: {
      kind: draft.kind,
      date: draft.date,
      accountId,
      toAccountId: draft.toAccountId,
      amount,
      payee: draft.payee,
      tags: draft.tags,
      splits: draft.kind === "transfer" ? [] : [{ categoryId: categoryId || null }],
    },
  };
}
