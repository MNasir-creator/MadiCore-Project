"use client";

import { useForm } from "react-hook-form";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { updatePassword } from "../actions";

type Values = { password: string; confirmPassword: string };

export function UpdatePasswordForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>();
  const { pending, formError, run } = useServerActionForm(setError);
  const hydrated = useHydrated();

  return (
    <form method="post" onSubmit={handleSubmit((v) => run(() => updatePassword(v)))} noValidate className="grid gap-5">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <Field id="password" label="New password" hint="At least 10 characters" error={errors.password?.message}>
        <PasswordInput
          {...fieldAria("password", errors.password?.message, "hint")}
          autoComplete="new-password"
          {...register("password")}
        />
      </Field>
      <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
        <PasswordInput
          {...fieldAria("confirmPassword", errors.confirmPassword?.message)}
          autoComplete="new-password"
          {...register("confirmPassword")}
        />
      </Field>
      <Button type="submit" size="lg" disabled={pending || !hydrated}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
