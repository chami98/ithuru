import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * "/" is two pages: the landing page for visitors and Home for signed-in people. This only picks which
 * to show. Home still checks the session itself, so it stays protected whatever happens here.
 */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
      return NextResponse.next();
    } catch {
      // Expired or not ours: treat as a visitor.
    }
  }
  return NextResponse.rewrite(new URL("/landing", request.url));
}

export const config = { matcher: "/" };
