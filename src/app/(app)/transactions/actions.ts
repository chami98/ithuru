"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { v7 as uuidv7 } from "uuid";
import { z } from "zod";
import { parseAmount } from "@/domain/money";
import { InvalidTransactionError, transactionSchema, type TransactionInput } from "@/domain/transaction";
import { fieldErrors, type FormState } from "@/lib/forms";
import { NotFoundError } from "@/server/repos/context";
import { flash } from "@/server/flash";
import { requireUser } from "@/server/session";
import { sniffMime, storage } from "@/server/storage";

const ids = z.array(z.uuid()).max(500);
const MAX_RECEIPT = 4 * 1024 * 1024;
const refresh = () => revalidatePath("/", "layout");

function fromForm(data: FormData) {
  const text = (name: string) => String(data.get(name) ?? "");
  const categories = data.getAll("splitCategory").map(String);
  const amounts = data.getAll("splitAmount").map(String);
  return {
    kind: text("kind"),
    date: text("date"),
    accountId: text("accountId"),
    toAccountId: text("kind") === "transfer" ? text("toAccountId") || null : null,
    amount: text("amount"),
    toAmount: text("toAmount"),
    payee: text("payee"),
    note: text("note"),
    status: text("status") || "cleared",
    tags: text("tags").split(",").map((t) => t.trim()).filter(Boolean),
    splits: categories.map((c, i) => ({ categoryId: c || null, amount: amounts[i] ?? "" })),
  } as TransactionInput;
}

export async function saveTransaction(id: string | null, _: FormState, data: FormData): Promise<FormState> {
  const { user, repos } = await requireUser();
  const input = fromForm(data);
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  // Check the receipt before saving anything, so a bad file does not leave half a result.
  const file = data.get("receipt");
  let receipt: { bytes: Uint8Array; mime: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_RECEIPT) return { errors: { receipt: "Choose a file under 4 MB" } };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffMime(bytes);
    if (!mime) return { errors: { receipt: "Use a JPEG, PNG, WebP or PDF file" } };
    receipt = { bytes, mime };
  }

  let savedId: string;
  try {
    if (id) {
      await repos.transactions.update(z.uuid().parse(id), input);
      savedId = id;
    } else {
      const clientId = z.uuid().safeParse(data.get("clientId"));
      savedId = await repos.transactions.create(input, { id: clientId.data });
    }
  } catch (e) {
    if (e instanceof InvalidTransactionError) return { errors: { [e.field]: e.message } };
    if (e instanceof NotFoundError) return { errors: { form: e.message } };
    throw e;
  }
  if (receipt) {
    const receiptId = uuidv7();
    await storage.put(user.id, receiptId, receipt.bytes);
    await repos.transactions.addReceipt(savedId, { id: receiptId, mime: receipt.mime, size: receipt.bytes.length });
  }
  refresh();
  await flash(id ? "Transaction updated" : "Transaction added");
  redirect("/transactions");
}

export async function quickAdd(id: string, input: TransactionInput, tokens: string[], source: "quick" | "sms" = "quick") {
  const { repos, settings, today } = await requireUser();
  try {
    await repos.transactions.create(input, {
      id: z.uuid().parse(id),
      source: source === "sms" ? "sms" : "quick",
      tokens: z.array(z.string().max(60)).max(8).parse(tokens),
    });
  } catch (e) {
    if (e instanceof InvalidTransactionError || e instanceof NotFoundError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Check what you typed" };
    throw e;
  }
  refresh();
  return { alerts: await repos.budgets.newAlerts(today, settings.monthStartDay) };
}

export async function removeTransactions(list: string[]) {
  const { repos } = await requireUser();
  const count = await repos.transactions.remove(ids.parse(list));
  refresh();
  return count;
}

export async function restoreTransactions(list: string[]) {
  const { repos } = await requireUser();
  await repos.transactions.restore(ids.parse(list));
  refresh();
}

export async function bulkEdit(list: string[], patch: { categoryId?: string; status?: string; tag?: string }) {
  const { repos } = await requireUser();
  const parsed = z
    .object({
      categoryId: z.uuid().optional(),
      status: z.enum(["pending", "cleared", "reconciled"]).optional(),
      tag: z.string().trim().min(1).max(40).optional(),
    })
    .parse(patch);
  const count = await repos.transactions.bulkEdit(ids.parse(list), parsed);
  refresh();
  return count;
}

export async function dismissDuplicate(a: string, b: string) {
  const { repos } = await requireUser();
  await repos.transactions.dismissDuplicate(z.uuid().parse(a), z.uuid().parse(b));
  refresh();
}

export async function saveView(query: string, data: FormData) {
  const { repos } = await requireUser();
  const name = z.string().trim().min(1).max(40).safeParse(data.get("name"));
  if (name.success) await repos.library.saveView(name.data, query.slice(0, 500));
  refresh();
}

export async function removeView(id: string) {
  const { repos } = await requireUser();
  await repos.library.removeView(z.uuid().parse(id));
  refresh();
}

export async function saveAsTemplate(id: string, data: FormData) {
  const { repos } = await requireUser();
  const name = z.string().trim().min(1).max(40).safeParse(data.get("name"));
  if (!name.success) return;
  const row = await repos.transactions.get(z.uuid().parse(id));
  const from = row.entries[0]!;
  const to = row.kind === "transfer" ? row.entries[1] : null;
  await repos.library.saveTemplate(name.data, {
    kind: row.kind,
    accountId: from.accountId,
    toAccountId: to?.accountId ?? "",
    amountMinor: (from.amountMinor < 0n ? -from.amountMinor : from.amountMinor).toString(),
    categoryId: row.splits[0]?.categoryId ?? "",
    payee: row.payee,
    note: row.note,
    tags: row.tags.join(", "),
  });
  refresh();
}

export async function removeReceipt(id: string) {
  const { user, repos } = await requireUser();
  const receiptId = z.uuid().parse(id);
  await repos.transactions.removeReceipt(receiptId);
  await storage.remove(user.id, receiptId);
  refresh();
}

export async function reconcileAccount(accountId: string, _: FormState, data: FormData): Promise<FormState> {
  const { repos, today } = await requireUser();
  const account = await repos.accounts.get(z.uuid().parse(accountId), today);
  const typed = parseAmount(String(data.get("actual") ?? ""), account.currency);
  if (typed === null) return { errors: { actual: "Enter the balance, like 12500.00" } };
  const liability = account.type === "credit_card" || account.type === "loan";
  const difference = await repos.transactions.reconcile(account.id, liability ? -typed : typed, today);
  refresh();
  return { message: difference === 0n ? "Already matched. Marked as reconciled." : "Adjusted and marked as reconciled." };
}
