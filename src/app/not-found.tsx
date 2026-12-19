import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="sr-only">Not found</h1>
      <EmptyState icon={SearchX} title="Not found" body="That page does not exist, or it is not yours." href="/" action="Go home" />
    </main>
  );
}
