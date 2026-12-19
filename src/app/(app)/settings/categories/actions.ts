"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/session";

const name = z.string().trim().min(1).max(40);
const refresh = () => revalidatePath("/", "layout");

export async function addCategory(data: FormData) {
  const { repos } = await requireUser();
  const parsed = z
    .object({ name, kind: z.enum(["expense", "income"]), parentId: z.union([z.uuid(), z.literal("")]) })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) return;
  await repos.categories.create({ ...parsed.data, parentId: parsed.data.parentId || null });
  refresh();
}

export async function renameCategory(id: string, data: FormData) {
  const { repos } = await requireUser();
  const parsed = name.safeParse(data.get("name"));
  if (!parsed.success) return;
  await repos.categories.update(z.uuid().parse(id), { name: parsed.data });
  refresh();
}

export async function setCategoryArchived(id: string, archived: boolean) {
  const { repos } = await requireUser();
  await repos.categories.update(z.uuid().parse(id), { archived });
  refresh();
}

export async function removeTag(id: string) {
  const { repos } = await requireUser();
  await repos.library.removeTag(z.uuid().parse(id));
  refresh();
}

export async function removeTemplate(id: string) {
  const { repos } = await requireUser();
  await repos.library.removeTemplate(z.uuid().parse(id));
  refresh();
}
