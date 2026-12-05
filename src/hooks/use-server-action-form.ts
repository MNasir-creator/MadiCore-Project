"use client";

import { useState, useTransition } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ActionResult } from "@/lib/actions/result";

/**
 * Runs a server action from a react-hook-form submit handler and maps the result back onto
 * the form: field errors go to their fields, everything else to a form-level message.
 */
export function useServerActionForm<T extends FieldValues>(setError: UseFormSetError<T>) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  const [formMessage, setFormMessage] = useState<string>();

  function run(action: () => Promise<ActionResult | undefined>) {
    setFormError(undefined);
    setFormMessage(undefined);
    startTransition(async () => {
      const result = await action();
      if (!result) return; // the action redirected
      if (result.ok) {
        setFormMessage(result.message);
        return;
      }
      setFormError(result.error);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(field as Path<T>, { message });
      }
    });
  }

  return { pending, formError, formMessage, run };
}
