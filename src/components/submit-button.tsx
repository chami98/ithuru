"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Shows that its form is being sent. */
export function SubmitButton(props: React.ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending} {...props} />;
}

/** For deletes that cannot be undone: the first press asks, the second does it. */
export function ConfirmSubmit({ children, confirm }: { children: React.ReactNode; confirm: string }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();
  return (
    <Button
      key={armed ? "confirm" : "ask"}
      type={armed ? "submit" : "button"}
      variant="destructive"
      loading={pending}
      autoFocus={armed}
      onBlur={() => !pending && setArmed(false)}
      onClick={(e) => {
        if (armed) return;
        e.preventDefault();
        setArmed(true);
      }}
    >
      {armed ? confirm : children}
    </Button>
  );
}
