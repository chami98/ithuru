"use client";

import { useEffect } from "react";
import { toast } from "sonner";

export function FlashToast({ value }: { value?: string }) {
  useEffect(() => {
    if (!value) return;
    const [id, ...message] = value.split("|");
    toast.success(message.join("|"), { id });
    document.cookie = "ithuru_flash=; path=/; max-age=0";
  }, [value]);
  return null;
}
