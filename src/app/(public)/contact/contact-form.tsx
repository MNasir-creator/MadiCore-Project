"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { contactSchema, type ContactInput } from "@/lib/validation/contact";

export function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput>({ resolver: zodResolver(contactSchema), defaultValues: { topic: "appointments" } });

  // Phase 2: submit through a server action into `contact_messages`.
  const onSubmit = async () => setSubmitted(true);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-xl gap-5">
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
        <Button type="submit" disabled={isSubmitting}>
          Send message
        </Button>
      </div>
      {submitted ? (
        <p role="status" className="flex gap-2 rounded-control bg-apricot-100 px-4 py-3 text-sm text-apricot-700">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Your message looks good, but it wasn&apos;t sent: message delivery is connected in the next build phase.
        </p>
      ) : null}
    </form>
  );
}
