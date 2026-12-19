import { reposFor } from "@/server/repos";
import { getSession } from "@/server/session";

export async function GET() {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const data = await reposFor(session.user.id).data.exportAll();
  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), email: session.user.email, ...data },
    // Money is in minor units; strings keep every digit. Receipt bytes are written as base64.
    (_, value) => {
      if (typeof value === "bigint") return value.toString();
      if (value?.type === "Buffer" && Array.isArray(value.data)) return Buffer.from(value.data).toString("base64");
      return value;
    },
  );
  // Streamed, because Vercel caps the size of a response sent in one piece.
  return new Response(new Blob([body]).stream(), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ithuru-export.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
