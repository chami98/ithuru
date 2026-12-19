import { reposFor } from "@/server/repos";
import { getSession } from "@/server/session";
import { storage } from "@/server/storage";

export async function GET() {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const data = await reposFor(session.user.id).data.exportAll();
  const attachments = await Promise.all(
    (data.attachments as { id: string }[]).map(async (a) => ({
      ...a,
      base64: await storage.get(session.user.id, a.id).then((b) => b.toString("base64"), () => null),
    })),
  );
  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), email: session.user.email, ...data, attachments },
    // Money is in minor units; strings keep every digit.
    (_, value) => (typeof value === "bigint" ? value.toString() : value),
    2,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ithuru-export.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
