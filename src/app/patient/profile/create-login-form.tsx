"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { createLoginSchema, type CreateLoginInput } from "@/lib/validation/guest";
import { createLogin } from "../actions";

export function CreateLoginForm() {
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors: e },
  } = useForm<CreateLoginInput>({
    resolver: zodResolver(createLoginSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();
  return (
    <form
      method="post"
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit(() => run(() => createLogin(getValues())))}
    >
      <Field id="cl-email" label="Email" error={e.email?.message} className="sm:col-span-2">
        <Input {...fieldAria("cl-email", e.email?.message)} type="email" autoComplete="email" {...register("email")} />
      </Field>
      <Field id="cl-password" label="Password" error={e.password?.message} hint="At least 10 characters.">
        <PasswordInput
          {...fieldAria("cl-password", e.password?.message, "x")}
          autoComplete="new-password"
          {...register("password")}
        />
      </Field>
      <Field id="cl-confirm" label="Repeat password" error={e.confirmPassword?.message}>
        <PasswordInput
          {...fieldAria("cl-confirm", e.confirmPassword?.message)}
          autoComplete="new-password"
          {...register("confirmPassword")}
        />
      </Field>
      {formError ? (
        <FormAlert tone="error" className="sm:col-span-2">
          {formError}
        </FormAlert>
      ) : null}
      {formMessage ? (
        <FormAlert tone="success" className="sm:col-span-2">
          {formMessage}
        </FormAlert>
      ) : null}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={!hydrated || pending}>
          {pending ? "Saving…" : "Create my login"}
        </Button>
      </div>
    </form>
  );
}
