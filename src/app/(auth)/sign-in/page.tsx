import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/server/auth";
import { getSession } from "@/server/session";

export const metadata = { title: "Sign in" };

export default async function Page() {
  if (await getSession()) redirect("/");
  return <AuthForm mode="sign-in" google={googleEnabled} />;
}
