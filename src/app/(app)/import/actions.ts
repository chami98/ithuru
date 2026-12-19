"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DATE_FORMATS, guessMapping, MAX_IMPORT_ROWS, type Mapping } from "@/domain/import";
import { NotFoundError } from "@/server/repos/context";
import { requireUser } from "@/server/session";
import { readTable, UnreadableFileError } from "@/server/spreadsheet";

const column = z.number().int().min(0).max(200);
const mappingSchema = z.object({
  date: column,
  dateFormat: z.enum(DATE_FORMATS),
  amount: column.nullable(),
  debit: column.nullable(),
  credit: column.nullable(),
  positiveIsExpense: z.boolean(),
  payee: column.nullable(),
  note: column.nullable(),
  category: column.nullable(),
});
const table = z.array(z.array(z.string().max(2000)).max(201)).max(MAX_IMPORT_ROWS);

export async function readFile(data: FormData) {
  const { repos } = await requireUser();
  const file = data.get("file");
  const accountId = z.uuid().safeParse(data.get("accountId"));
  if (!accountId.success) return { error: "Choose an account" };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file" };
  if (file.size > 2 * 1024 * 1024) return { error: "Choose a file under 2 MB" };
  try {
    const [headers, ...rows] = await readTable(file.name, Buffer.from(await file.arrayBuffer()));
    const saved = await repos.capture.mapping(accountId.data);
    const fits = saved && [saved.date, saved.amount, saved.debit, saved.credit, saved.payee].every((c) => c === null || c < headers!.length);
    return {
      fileName: file.name.slice(0, 200),
      headers: headers!,
      rows,
      mapping: (fits ? saved : guessMapping(headers!, rows.slice(0, 50))) as Mapping,
    };
  } catch (e) {
    if (e instanceof UnreadableFileError) return { error: e.message };
    throw e;
  }
}

export async function previewImport(accountId: string, data: string[][], mapping: Mapping) {
  const { repos } = await requireUser();
  return repos.capture.preview(z.uuid().parse(accountId), table.parse(data), mappingSchema.parse(mapping));
}

export async function commitImport(input: { batchId: string; accountId: string; fileName: string; data: string[][]; mapping: Mapping; lines: number[] }) {
  const { repos } = await requireUser();
  const parsed = z
    .object({
      batchId: z.uuid(),
      accountId: z.uuid(),
      fileName: z.string().max(200),
      data: table,
      mapping: mappingSchema,
      lines: z.array(z.number().int()).max(MAX_IMPORT_ROWS),
    })
    .parse(input);
  try {
    const count = await repos.capture.commit(parsed);
    revalidatePath("/", "layout");
    return { count };
  } catch (e) {
    if (e instanceof NotFoundError) return { error: e.message };
    throw e;
  }
}

export async function undoImport(batchId: string) {
  const { repos } = await requireUser();
  await repos.capture.undo(z.uuid().parse(batchId));
  revalidatePath("/", "layout");
}
