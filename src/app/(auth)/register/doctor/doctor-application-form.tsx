"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthPendingNotice } from "@/components/auth/auth-card";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SPECIALIZATIONS } from "@/lib/catalog/specializations";
import { CREDENTIAL_UPLOAD, doctorApplicationSchema, type DoctorApplicationInput } from "@/lib/validation/auth";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-line pt-6 first:border-0 first:pt-0 sm:grid-cols-2">
      <legend className="mb-1 text-lg font-bold sm:col-span-2">{title}</legend>
      {children}
    </fieldset>
  );
}

export function DoctorApplicationForm() {
  const [pending, setPending] = useState(false);
  const [fileError, setFileError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DoctorApplicationInput>({
    resolver: zodResolver(doctorApplicationSchema),
    defaultValues: { practiceCountry: "Pakistan" },
  });

  const checkFiles = (files: FileList | null) => {
    if (!files) return setFileError(undefined);
    for (const f of Array.from(files)) {
      if (!(CREDENTIAL_UPLOAD.mimeTypes as readonly string[]).includes(f.type))
        return setFileError(`${f.name} isn't a PDF, JPG or PNG`);
      if (f.size > CREDENTIAL_UPLOAD.maxBytes) return setFileError(`${f.name} is larger than 5 MB`);
    }
    setFileError(undefined);
  };

  // Phase 2/5: server action → signUp → doctor_applications (status pending_verification)
  // → documents to the private doctor-credentials bucket. No doctor role is granted here.
  const onSubmit = async () => setPending(true);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-8">
      <Section title="About you">
        <Field id="fullName" label="Full name" error={errors.fullName?.message}>
          <Input {...fieldAria("fullName", errors.fullName?.message)} autoComplete="name" {...register("fullName")} />
        </Field>
        <Field
          id="professionalTitle"
          label="Professional title"
          hint="For example: Consultant Cardiologist"
          error={errors.professionalTitle?.message}
        >
          <Input
            {...fieldAria("professionalTitle", errors.professionalTitle?.message, "hint")}
            {...register("professionalTitle")}
          />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            {...fieldAria("email", errors.email?.message)}
            type="email"
            autoComplete="email"
            {...register("email")}
          />
        </Field>
        <Field id="phone" label="Mobile number" error={errors.phone?.message}>
          <Input
            {...fieldAria("phone", errors.phone?.message)}
            type="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            {...register("phone")}
          />
        </Field>
      </Section>

      <Section title="Practice and training">
        <Field id="specialization" label="Specialisation" error={errors.specialization?.message}>
          <NativeSelect
            {...fieldAria("specialization", errors.specialization?.message)}
            {...register("specialization")}
            defaultValue=""
          >
            <option value="" disabled>
              Choose
            </option>
            {SPECIALIZATIONS.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="experienceYears" label="Years of experience" error={errors.experienceYears?.message}>
          <Input
            {...fieldAria("experienceYears", errors.experienceYears?.message)}
            type="number"
            min={0}
            max={60}
            inputMode="numeric"
            {...register("experienceYears")}
          />
        </Field>
        <Field
          id="qualifications"
          label="Qualifications"
          hint="One per line, for example: MBBS, FCPS (Cardiology)"
          error={errors.qualifications?.message}
          className="sm:col-span-2"
        >
          <Textarea
            {...fieldAria("qualifications", errors.qualifications?.message, "hint")}
            rows={3}
            {...register("qualifications")}
          />
        </Field>
        <Field
          id="institution"
          label="Medical institution"
          error={errors.institution?.message}
          className="sm:col-span-2"
        >
          <Input {...fieldAria("institution", errors.institution?.message)} {...register("institution")} />
        </Field>
        <Field id="trainingCountry" label="Training country" error={errors.trainingCountry?.message}>
          <Input
            {...fieldAria("trainingCountry", errors.trainingCountry?.message)}
            autoComplete="country-name"
            {...register("trainingCountry")}
          />
        </Field>
        <Field id="practiceCountry" label="Practice country" error={errors.practiceCountry?.message}>
          <Input {...fieldAria("practiceCountry", errors.practiceCountry?.message)} {...register("practiceCountry")} />
        </Field>
      </Section>

      <Section title="Verification">
        <Field
          id="licenseNumber"
          label="PMDC or licence number"
          hint="Kept private. Never shown on your public profile."
          error={errors.licenseNumber?.message}
        >
          <Input
            {...fieldAria("licenseNumber", errors.licenseNumber?.message, "hint")}
            {...register("licenseNumber")}
          />
        </Field>
        <Field
          id="documents"
          label="Supporting documents"
          hint="Licence and degree certificates. PDF, JPG or PNG, up to 5 MB each."
          error={fileError}
        >
          <Input
            {...fieldAria("documents", fileError, "hint")}
            type="file"
            multiple
            accept={CREDENTIAL_UPLOAD.mimeTypes.join(",")}
            className="h-auto py-2 file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:font-semibold file:text-teal-700"
            onChange={(e) => checkFiles(e.target.files)}
          />
        </Field>
      </Section>

      <Section title="Sign-in details">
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
      </Section>

      <div className="grid gap-4">
        <label className="flex items-start gap-3 text-[0.95rem]">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-teal-600"
            aria-invalid={errors.attest ? true : undefined}
            aria-describedby={errors.attest ? "attest-error" : undefined}
            {...register("attest")}
          />
          <span>
            I confirm these details are accurate and agree that MediCore may verify them with the issuing bodies.
          </span>
        </label>
        {errors.attest ? (
          <p id="attest-error" role="alert" className="-mt-2 text-sm text-coral-600">
            {errors.attest.message}
          </p>
        ) : null}
        <Button type="submit" size="lg" disabled={isSubmitting || Boolean(fileError)}>
          Submit application
        </Button>
        {pending ? <AuthPendingNotice action="submitting applications" /> : null}
      </div>
    </form>
  );
}
