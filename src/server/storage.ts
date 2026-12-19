import "server-only";
import { and, eq } from "drizzle-orm";
import { attachmentFiles } from "@/db/schema";
import { NotFoundError, withUser } from "./repos/context";

const own = (userId: string, id: string) => and(eq(attachmentFiles.userId, userId), eq(attachmentFiles.id, id));

/** Receipt files. Vercel has no lasting disk, so the bytes live in Postgres. */
export const storage = {
  put: (userId: string, id: string, data: Uint8Array) =>
    withUser(userId, async (tx) => {
      await tx.insert(attachmentFiles).values({ userId, id, data: Buffer.from(data) });
    }),
  get: (userId: string, id: string) =>
    withUser(userId, async (tx) => {
      const [row] = await tx.select().from(attachmentFiles).where(own(userId, id));
      if (!row) throw new NotFoundError("Receipt");
      return row.data;
    }),
  remove: (userId: string, id: string) =>
    withUser(userId, async (tx) => {
      await tx.delete(attachmentFiles).where(own(userId, id));
    }),
};

/** Decides the type from the file's own bytes, not from what the browser claims. */
export function sniffMime(data: Uint8Array): string | null {
  const starts = (...bytes: number[]) => bytes.every((b, i) => data[i] === b);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(0x52, 0x49, 0x46, 0x46) && Buffer.from(data.subarray(8, 12)).toString() === "WEBP") return "image/webp";
  return null;
}
