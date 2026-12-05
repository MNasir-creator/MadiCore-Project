"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AuthPendingNotice } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { passwordResetRequestSchema } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.input<typeof passwordResetRequestSchema>>({ resolver: zodResolver(passwordResetRequestSchema) });

  return (
    <form onSubmit={handleSubmit(() => setPending(true))} noValidate className="grid gap-5">
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input
          {...fieldAria("email", errors.email?.message)}
          type="email"
          autoComplete="email"
          {...register("email")}
        />
      </Field>
      <Button type="submit" size="lg">
        Send reset link
      </Button>
      {pending ? <AuthPendingNotice action="password reset" /> : null}
    </form>
  );
}
