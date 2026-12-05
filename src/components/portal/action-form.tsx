"use client";

import { useRef, useState, useTransition } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import type { ActionResult } from "@/lib/actions/result";
import { cn } from "@/lib/utils";

/**
 * A plain form whose named fields are sent to a server action as an object
 * (plus any fixed `payload`). The server validates everything again.
 */
export function ActionForm({
  action,
  payload,
  submitLabel,
  pendingLabel = "Saving…",
  variant = "primary",
  resetOnSuccess = true,
  className,
  children,
}: {
  action: (input: unknown) => Promise<ActionResult>;
  payload?: Record<string, unknown>;
  submitLabel: string;
  pendingLabel?: string;
  variant?: ButtonProps["variant"];
  resetOnSuccess?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const hydrated = useHydrated();
  const ref = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<ActionResult>();
  const [pending, startTransition] = useTransition();
  return (
    <form
      ref={ref}
      method="post"
      noValidate
      className={cn("grid gap-3", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget).entries());
        setResult(undefined);
        startTransition(async () => {
          const r = await action({ ...values, ...payload });
          setResult(r);
          if (r.ok && resetOnSuccess) ref.current?.reset();
        });
      }}
    >
      {children}
      {result && !result.ok ? <FormAlert tone="error">{result.error}</FormAlert> : null}
      {result?.ok && result.message ? <FormAlert tone="success">{result.message}</FormAlert> : null}
      <div>
        <Button type="submit" variant={variant} size="sm" disabled={!hydrated || pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
