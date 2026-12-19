"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { clearContext, queued } from "@/lib/offline-queue";

const subscribe = () => () => {};

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="theme">Theme</Label>
      <NativeSelect id="theme" value={mounted ? theme : "system"} onChange={(e) => setTheme(e.target.value)}>
        <NativeSelectOption value="system">Match device</NativeSelectOption>
        <NativeSelectOption value="light">Light</NativeSelectOption>
        <NativeSelectOption value="dark">Dark</NativeSelectOption>
      </NativeSelect>
    </div>
  );
}

export function SignOutButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [unsynced, setUnsynced] = useState(0);
  return (
    <div className="grid justify-items-start gap-2">
      {unsynced > 0 && (
        <p role="alert" className="text-sm font-medium">
          ⚠ {unsynced} offline {unsynced === 1 ? "entry has" : "entries have"} not synced. Signing out keeps them on this
          device until you sign in again.
        </p>
      )}
      <Button
        variant="outline"
        onClick={async () => {
          const waiting = (await queued(userId)).length;
          if (waiting && !unsynced) return setUnsynced(waiting);
          const out = await fetch("/api/session", { method: "DELETE" }).catch(() => null);
          if (!out?.ok) return;
          clearContext();
          router.push("/sign-in");
          router.refresh();
        }}
      >
        {unsynced > 0 ? "Sign out anyway" : "Sign out"}
      </Button>
    </div>
  );
}
