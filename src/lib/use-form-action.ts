"use client";

import { startTransition, useActionState } from "react";
import type { FormState } from "./forms";

/**
 * Like useActionState with <form action>, without React resetting the fields afterwards,
 * so a rejected form keeps exactly what was typed.
 */
export function useFormAction(action: (state: FormState, data: FormData) => Promise<FormState>) {
  const [state, dispatch, pending] = useActionState(action, {});
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }
  return { state, onSubmit, pending };
}
