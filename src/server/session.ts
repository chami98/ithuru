import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { todayIn } from "@/domain/dates";
import { auth } from "./auth";
import { reposFor } from "./repos";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Every page and action calls this; there is no other source of the user id. */
export const requireUser = cache(async () => {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const repos = reposFor(session.user.id);
  const settings = await repos.settings.get();
  return { user: session.user, repos, settings, today: todayIn(settings.timezone) };
});
