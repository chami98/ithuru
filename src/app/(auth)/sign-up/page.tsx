import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/server/session";

export const metadata = { title: "Sign up" };

export default async function Page() {
  if (await getSession()) redirect("/");
  return <AuthForm mode="sign-up" />;
}
