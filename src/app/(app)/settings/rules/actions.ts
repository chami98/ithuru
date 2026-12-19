"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireUser } from "@/server/session";

const schema = z
  .object({
    contains: z.string().trim().min(2, "Use at least two characters").max(60),
    categoryId: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
    payee: z.string().trim().max(120),
    tag: z.string().trim().max(40),
    priority: z.coerce.number().int().min(1, "Use 1 to 999").max(999, "Use 1 to 999"),
  })
  .refine((v) => v.categoryId || v.payee || v.tag, { message: "Choose something for the rule to set", path: ["form"] });

export async function addRule(_: FormState, data: FormData): Promise<FormState> {
  const { repos } = await requireUser();
  const parsed = schema.safeParse(formValues(data));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  await repos.capture.addRule(parsed.data);
  revalidatePath("/", "layout");
  return { message: "Rule added" };
}

export async function removeRule(id: string) {
  const { repos } = await requireUser();
  await repos.capture.removeRule(z.uuid().parse(id));
  revalidatePath("/", "layout");
}
