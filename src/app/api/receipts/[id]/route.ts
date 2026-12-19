import { isUuid, reposFor } from "@/server/repos";
import { NotFoundError } from "@/server/repos/context";
import { getSession } from "@/server/session";
import { storage } from "@/server/storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  try {
    const receipt = await reposFor(session.user.id).transactions.receipt(id);
    const data = await storage.get(session.user.id, id);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": receipt.mime,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      },
    });
  } catch (e) {
    if (e instanceof NotFoundError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
