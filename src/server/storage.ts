import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Receipt files on local disk, one folder per user. Swap this module for S3 when hosting. */
// The ignore comments stop the bundler from packing the whole project because the path is chosen at run time.
const root = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "storage");
const UUID = /^[0-9a-f-]{36}$/i;
function location(userId: string, id: string) {
  if (!UUID.test(userId) || !UUID.test(id)) throw new Error("Bad storage key");
  return path.join(/*turbopackIgnore: true*/ root(), userId, id);
}

export const storage = {
  async put(userId: string, id: string, data: Uint8Array) {
    const file = location(userId, id);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(/*turbopackIgnore: true*/ file, data);
  },
  get: (userId: string, id: string) => readFile(/*turbopackIgnore: true*/ location(userId, id)),
  remove: (userId: string, id: string) => rm(location(userId, id), { force: true }),
  removeUser: (userId: string) => rm(path.dirname(location(userId, userId)), { recursive: true, force: true }),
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
