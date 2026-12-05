"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { contactSchema, type ContactInput } from "@/lib/validation/contact";
import { submitContactMessage } from "./actions";

export function ContactForm() {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ContactInput>({ resolver: zodResolver(contactSchema), defaultValues: { topic: "appointments" } });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();

  return (
    <form
      method="post"
      onSubmit={handleSubmit((v) =>
        run(async () => {
          const r = await submitContactMessage(v);
          if (r.ok) reset();
          return r;
        }),
      )}
      noValidate
      className="grid max-w-xl gap-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-name" label="Your name" error={errors.name?.message}>
          <Input {...fieldAria("c-name", errors.name?.message)} autoComplete="name" {...register("name")} />
        </Field>
        <Field id="c-email" label="Email" error={errors.email?.message}>
          <Input
            {...fieldAria("c-email", errors.email?.message)}
            type="email"
            autoComplete="email"
            {...register("email")}
          />
        </Field>
      </div>
      <Field id="c-topic" label="What is it about?" error={errors.topic?.message}>
        <NativeSelect {...fieldAria("c-topic", errors.topic?.message)} {...register("topic")}>
          <option value="appointments">Appointments</option>
          <option value="billing">Billing</option>
          <option value="doctor_application">Joining as a doctor</option>
          <option value="technical">Problem with the website</option>
          <option value="other">Something else</option>
        </NativeSelect>
      </Field>
      <Field id="c-message" label="Message" error={errors.message?.message}>
        <Textarea {...fieldAria("c-message", errors.message?.message)} rows={6} {...register("message")} />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending || !hydrated}>
          {pending ? "Sending…" : "Send message"}
        </Button>
      </div>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      {formMessage ? <FormAlert tone="success">{formMessage}</FormAlert> : null}
    </form>
  );
}
