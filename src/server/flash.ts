import "server-only";
import { cookies } from "next/headers";

/** A message for the next screen to show once. */
export async function flash(message: string) {
  (await cookies()).set("ithuru_flash", `${Date.now()}|${message}`, { path: "/", maxAge: 30, sameSite: "lax" });
}
