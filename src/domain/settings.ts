import { z } from "zod";
import { isTimezone } from "./dates";
import { CURRENCY_CODES } from "./money";

export const settingsSchema = z.object({
  baseCurrency: z.enum(CURRENCY_CODES),
  timezone: z.string().refine(isTimezone, "Unknown timezone"),
  monthStartDay: z.coerce.number().int().min(1, "Use a day from 1 to 28").max(28, "Use a day from 1 to 28"),
});
export type Settings = z.output<typeof settingsSchema>;
