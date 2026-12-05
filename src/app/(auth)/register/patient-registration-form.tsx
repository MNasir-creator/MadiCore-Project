"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { patientRegistrationSchema, type PatientRegistrationInput } from "@/lib/validation/auth";
import { signUpPatient } from "../actions";

export function PatientRegistrationForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PatientRegistrationInput>({ resolver: zodResolver(patientRegistrationSchema) });
  const { pending, formError, run } = useServerActionForm(setError);
  const hydrated = useHydrated();

  return (
    <form
      method="post"
      onSubmit={handleSubmit((v) => run(() => signUpPatient(v)))}
      noValidate
      className="grid gap-5 sm:grid-cols-2"
    >
      {formError ? (
        <FormAlert tone="error" className="sm:col-span-2">
          {formError}
        </FormAlert>
      ) : null}
      <Field id="fullName" label="Full name" error={errors.fullName?.message} className="sm:col-span-2">
        <Input {...fieldAria("fullName", errors.fullName?.message)} autoComplete="name" {...register("fullName")} />
      </Field>
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input
          {...fieldAria("email", errors.email?.message)}
          type="email"
          autoComplete="email"
          {...register("email")}
        />
      </Field>
      <Field id="phone" label="Mobile number" hint="For appointment reminders" error={errors.phone?.message}>
        <Input
          {...fieldAria("phone", errors.phone?.message, "hint")}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0300 1234567"
          {...register("phone")}
        />
      </Field>
      <Field id="dateOfBirth" label="Date of birth" error={errors.dateOfBirth?.message}>
        <Input
          {...fieldAria("dateOfBirth", errors.dateOfBirth?.message)}
          type="date"
          autoComplete="bday"
          {...register("dateOfBirth")}
        />
      </Field>
      <Field id="gender" label="Gender" optional error={errors.gender?.message}>
        <NativeSelect
          {...fieldAria("gender", errors.gender?.message)}
          {...register("gender", { setValueAs: (v) => (v === "" ? undefined : v) })}
        >
          <option value="">Choose</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </NativeSelect>
      </Field>
      <Field id="password" label="Password" hint="At least 10 characters" error={errors.password?.message}>
        <PasswordInput
          {...fieldAria("password", errors.password?.message, "hint")}
          autoComplete="new-password"
          {...register("password")}
        />
      </Field>
      <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword?.message}>
        <PasswordInput
          {...fieldAria("confirmPassword", errors.confirmPassword?.message)}
          autoComplete="new-password"
          {...register("confirmPassword")}
        />
      </Field>
      <div className="sm:col-span-2">
        <label className="flex items-start gap-3 text-[0.95rem]">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-teal-600"
            aria-invalid={errors.acceptTerms ? true : undefined}
            aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined}
            {...register("acceptTerms")}
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-semibold text-teal-600 hover:underline">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-teal-600 hover:underline">
              privacy policy
            </Link>
            , and understand MediCore is not for emergencies.
          </span>
        </label>
        {errors.acceptTerms ? (
          <p id="acceptTerms-error" role="alert" className="mt-1.5 text-sm text-coral-600">
            {errors.acceptTerms.message}
          </p>
        ) : null}
      </div>
      <div className="grid gap-4 sm:col-span-2">
        <Button type="submit" size="lg" disabled={pending || !hydrated}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-sm text-ink-600">
          We&apos;ll email you a link to confirm your address before you can sign in.
        </p>
      </div>
    </form>
  );
}
