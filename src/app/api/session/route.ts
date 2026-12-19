import { z } from "zod";
import { verifyIdToken } from "@/server/firebase";
import { endSession, startSession } from "@/server/session";

// Only this site's own pages may sign someone in or out.
function foreign(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || new URL(origin).host !== request.headers.get("host");
}

export async function POST(request: Request) {
  if (foreign(request)) return new Response("Forbidden", { status: 403 });
  const body = z.object({ idToken: z.string().max(5000) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response("Bad request", { status: 400 });
  const identity = await verifyIdToken(body.data.idToken);
  if (!identity) return new Response("Sign in again", { status: 401 });
  await startSession(identity);
  return new Response(null, { status: 204 });
}

export async function DELETE(request: Request) {
  if (foreign(request)) return new Response("Forbidden", { status: 403 });
  await endSession();
  return new Response(null, { status: 204 });
}
