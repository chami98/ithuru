import { z } from "zod";
import { InvalidTransactionError, type TransactionInput } from "@/domain/transaction";
import { reposFor } from "@/server/repos";
import { NotFoundError } from "@/server/repos/context";
import { getSession } from "@/server/session";

const body = z.object({
  userId: z.uuid(),
  items: z.array(z.object({ id: z.uuid(), input: z.record(z.string(), z.unknown()), tokens: z.array(z.string().max(60)).max(8) })).max(100),
});

/** Receives entries made offline. Sending the same one twice records it once. */
export async function POST(request: Request) {
  // Only this site's own pages may post here.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return new Response("Forbidden", { status: 403 });
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  // Entries queued by someone else on a shared device must not land in this account.
  if (parsed.data.userId !== session.user.id) return new Response("Forbidden", { status: 403 });

  const repos = reposFor(session.user.id);
  const results: { id: string; error?: string }[] = [];
  for (const item of parsed.data.items) {
    try {
      await repos.transactions.create(item.input as TransactionInput, { id: item.id, source: "offline", tokens: item.tokens });
      results.push({ id: item.id });
    } catch (e) {
      if (e instanceof z.ZodError) results.push({ id: item.id, error: e.issues[0]?.message ?? "Not valid" });
      else if (e instanceof InvalidTransactionError || e instanceof NotFoundError) results.push({ id: item.id, error: e.message });
      else throw e;
    }
  }
  return Response.json({ results });
}
