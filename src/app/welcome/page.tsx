import { redirect } from "next/navigation";

/** The old address of first-time setup. */
export default function WelcomePage() {
  redirect("/onboarding");
}
