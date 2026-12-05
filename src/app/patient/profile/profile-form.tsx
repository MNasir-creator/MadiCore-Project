"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { patientProfileSchema, type PatientProfileInput, type PatientProfileOutput } from "@/lib/validation/profile";
import { updatePatientProfile } from "../actions";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-line pt-6 first:border-0 first:pt-0 sm:grid-cols-2">
      <legend className="mb-1 sm:col-span-2">
        <span className="block text-lg font-bold">{title}</span>
        {description ? <span className="block text-sm text-ink-600">{description}</span> : null}
      </legend>
      {children}
    </fieldset>
  );
}

export function ProfileForm({ defaults, email }: { defaults: PatientProfileInput; email: string }) {
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isDirty },
  } = useForm<PatientProfileInput, unknown, PatientProfileOutput>({
    resolver: zodResolver(patientProfileSchema),
    defaultValues: defaults,
  });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();
  const e = errors;

  // The server re-validates the raw input with the same schema.
  return (
    <form
      method="post"
      onSubmit={handleSubmit(() => run(() => updatePatientProfile(getValues())))}
      noValidate
      className="grid gap-8"
    >
      <Section title="Personal details">
        <Field id="fullName" label="Full name" error={e.fullName?.message}>
          <Input {...fieldAria("fullName", e.fullName?.message)} autoComplete="name" {...register("fullName")} />
        </Field>
        <Field id="email" label="Email" hint="Contact the clinic to change your sign-in email.">
          <Input id="email" value={email} readOnly disabled aria-describedby="email-hint" />
        </Field>
        <Field id="phone" label="Mobile number" optional error={e.phone?.message}>
          <Input
            {...fieldAria("phone", e.phone?.message)}
            type="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            {...register("phone")}
          />
        </Field>
        <Field id="dateOfBirth" label="Date of birth" optional error={e.dateOfBirth?.message}>
          <Input {...fieldAria("dateOfBirth", e.dateOfBirth?.message)} type="date" {...register("dateOfBirth")} />
        </Field>
        <Field id="gender" label="Gender" optional error={e.gender?.message}>
          <NativeSelect {...fieldAria("gender", e.gender?.message)} {...register("gender")}>
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
            <option value="prefer_not_to_say">Prefer not to say (recorded)</option>
          </NativeSelect>
        </Field>
        <Field id="city" label="City" optional error={e.city?.message}>
          <Input {...fieldAria("city", e.city?.message)} autoComplete="address-level2" {...register("city")} />
        </Field>
        <Field id="address" label="Address" optional error={e.address?.message} className="sm:col-span-2">
          <Input {...fieldAria("address", e.address?.message)} autoComplete="street-address" {...register("address")} />
        </Field>
      </Section>

      <Section title="Emergency contact" description="Someone the clinic can call if you're unwell during a visit.">
        <Field id="emergencyContactName" label="Name" optional error={e.emergencyContactName?.message}>
          <Input
            {...fieldAria("emergencyContactName", e.emergencyContactName?.message)}
            {...register("emergencyContactName")}
          />
        </Field>
        <Field id="emergencyContactPhone" label="Mobile number" optional error={e.emergencyContactPhone?.message}>
          <Input
            {...fieldAria("emergencyContactPhone", e.emergencyContactPhone?.message)}
            type="tel"
            {...register("emergencyContactPhone")}
          />
        </Field>
      </Section>

      <Section title="Health information" description="Shared only with doctors you have an appointment with.">
        <Field
          id="allergies"
          label="Known allergies"
          optional
          hint="For example: penicillin, peanuts"
          error={e.allergies?.message}
          className="sm:col-span-2"
        >
          <Textarea {...fieldAria("allergies", e.allergies?.message, "hint")} rows={2} {...register("allergies")} />
        </Field>
        <Field
          id="medicalHistory"
          label="Relevant medical history"
          optional
          error={e.medicalHistory?.message}
          className="sm:col-span-2"
        >
          <Textarea
            {...fieldAria("medicalHistory", e.medicalHistory?.message)}
            rows={4}
            {...register("medicalHistory")}
          />
        </Field>
      </Section>

      <Section title="Notifications" description="Messages never include diagnoses or medicine names.">
        <label className="flex items-start gap-3 text-[0.95rem] sm:col-span-2">
          <input type="checkbox" className="mt-1 size-4 accent-teal-600" {...register("emailEnabled")} />
          <span>Email me booking confirmations and reminders</span>
        </label>
        <label className="flex items-start gap-3 text-[0.95rem] sm:col-span-2">
          <input type="checkbox" className="mt-1 size-4 accent-teal-600" {...register("smsEnabled")} />
          <span>Text me reminders (needs a mobile number)</span>
        </label>
      </Section>

      <div className="grid gap-3">
        {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
        {formMessage ? <FormAlert tone="success">{formMessage}</FormAlert> : null}
        <Button type="submit" size="lg" disabled={pending || !isDirty || !hydrated} className="w-fit">
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
