"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { passwordResetRequestSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "../actions";

type Values = z.input<typeof passwordResetRequestSchema>;

export function ForgotPasswordForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(passwordResetRequestSchema) });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();

  return (
    <form
      method="post"
      onSubmit={handleSubmit((v) => run(() => requestPasswordReset(v)))}
      noValidate
      className="grid gap-5"
    >
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      {formMessage ? <FormAlert tone="success">{formMessage}</FormAlert> : null}
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input
          {...fieldAria("email", errors.email?.message)}
          type="email"
          autoComplete="email"
          {...register("email")}
        />
      </Field>
      <Button type="submit" size="lg" disabled={pending || !hydrated}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
