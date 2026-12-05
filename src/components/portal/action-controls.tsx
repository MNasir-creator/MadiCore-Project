"use client";

import { useState, useTransition } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import type { ActionResult } from "@/lib/actions/result";

type Action = (input: unknown) => Promise<ActionResult>;

/** A button that runs a server action with a fixed payload and reports the outcome inline. */
export function ActionButton({
  action,
  payload,
  children,
  pendingLabel,
  confirm,
  variant = "outline",
  size = "sm",
  className,
}: {
  action: Action;
  payload: unknown;
  children: React.ReactNode;
  pendingLabel?: string;
  /** asks for confirmation first (for irreversible steps) */
  confirm?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const hydrated = useHydrated();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>();

  return (
    <div className="grid justify-items-start gap-2">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={!hydrated || pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setResult(undefined);
          startTransition(async () => setResult(await action(payload)));
        }}
      >
        {pending ? (pendingLabel ?? "Saving…") : children}
      </Button>
      {result && !result.ok ? <FormAlert tone="error">{result.error}</FormAlert> : null}
      {result?.ok && result.message ? <FormAlert tone="success">{result.message}</FormAlert> : null}
    </div>
  );
}

/** Opens a short text box for a required reason, then runs the action with `{ ...payload, reason }`. */
export function ReasonAction({
  action,
  payload,
  trigger,
  label,
  submitLabel,
  minLength = 3,
  tone = "danger",
}: {
  action: Action;
  payload: Record<string, unknown>;
  trigger: string;
  label: string;
  submitLabel: string;
  minLength?: number;
  tone?: "danger" | "primary";
}) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<ActionResult>();
  const [pending, startTransition] = useTransition();
  const id = `reason-${Object.values(payload).join("-")}`;

  if (result?.ok) return result.message ? <FormAlert tone="success">{result.message}</FormAlert> : null;

  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={!hydrated}
        className={tone === "danger" ? "text-coral-600 hover:bg-coral-50" : undefined}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </Button>
    );

  const error = result && !result.ok ? (result.fieldErrors?.reason ?? result.error) : undefined;
  return (
    <div className="grid w-full gap-2 rounded-control border border-coral-600/20 bg-coral-50 p-3">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={2}
        maxLength={500}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="bg-paper"
        aria-invalid={error ? true : undefined}
      />
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={tone === "danger" ? "danger" : "primary"}
          size="sm"
          disabled={pending || reason.trim().length < minLength}
          onClick={() =>
            startTransition(async () => {
              setResult(undefined);
              setResult(await action({ ...payload, reason }));
            })
          }
        >
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Back
        </Button>
      </div>
    </div>
  );
}
