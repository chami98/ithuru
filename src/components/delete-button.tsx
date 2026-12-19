"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { removeTransactions } from "@/app/(app)/transactions/actions";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/lib/undo-toast";

export function DeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      className="text-destructive justify-self-start"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await removeTransactions([id]);
          undoToast("Transaction deleted", [id], "restore");
          router.push("/transactions");
        })
      }
    >
      Delete transaction
    </Button>
  );
}
