import type { z } from "zod";

export type FormState = {
  errors?: Record<string, string>;
  message?: string;
};

export function formValues(data: FormData): Record<string, string> {
  return Object.fromEntries([...data].filter((e): e is [string, string] => typeof e[1] === "string"));
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.map((i) => [String(i.path[0] ?? "form"), i.message]));
}
