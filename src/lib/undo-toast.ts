"use client";

import { toast } from "sonner";
import { removeTransactions, restoreTransactions } from "@/app/(app)/transactions/actions";

/** "restore" undoes a delete; "remove" undoes an add. */
export function undoToast(message: string, ids: string[], how: "restore" | "remove") {
  toast(message, {
    duration: 10_000,
    action: {
      label: "Undo",
      onClick: () => void (how === "restore" ? restoreTransactions(ids) : removeTransactions(ids)),
    },
  });
}
