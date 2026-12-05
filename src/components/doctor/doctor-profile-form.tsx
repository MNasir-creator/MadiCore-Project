"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { doctorProfileSchema, type DoctorProfileInput, type DoctorProfileOutput } from "@/lib/validation/doctor";
import { updateDoctorProfile } from "@/app/doctor/actions";

export function DoctorProfileForm({ defaults }: { defaults: DoctorProfileInput }) {
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors: e, isDirty },
  } = useForm<DoctorProfileInput, unknown, DoctorProfileOutput>({
    resolver: zodResolver(doctorProfileSchema),
    defaultValues: defaults,
  });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();

  return (
    <form
      method="post"
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={handleSubmit(() =>
        run(async () => {
          const values = getValues();
          const r = await updateDoctorProfile(values);
          if (r.ok) reset(values); // the saved values become the new baseline
          return r;
        }),
      )}
    >
      <Field
        id="biography"
        label="About you"
        optional
        error={e.biography?.message}
        hint="Shown on your public profile. Write for patients, in plain language."
        className="sm:col-span-2"
      >
        <Textarea {...fieldAria("biography", e.biography?.message, "x")} rows={6} {...register("biography")} />
      </Field>
      <Field id="subSpecialization" label="Special interest" optional error={e.subSpecialization?.message}>
        <Input
          {...fieldAria("subSpecialization", e.subSpecialization?.message)}
          placeholder="e.g. Diabetes care"
          {...register("subSpecialization")}
        />
      </Field>
      <Field id="languages" label="Languages" error={e.languages?.message} hint="Separate with commas.">
        <Input
          {...fieldAria("languages", e.languages?.message, "x")}
          placeholder="Urdu, English"
          {...register("languages")}
        />
      </Field>
      <Field id="consultationFee" label="Consultation fee (PKR)" error={e.consultationFee?.message}>
        <Input
          {...fieldAria("consultationFee", e.consultationFee?.message)}
          type="number"
          inputMode="numeric"
          min={0}
          step={100}
          {...register("consultationFee")}
        />
      </Field>
      <fieldset className="grid content-start gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Visit types you offer</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            value="in_person"
            className="size-4 accent-teal-600"
            {...register("consultationTypes")}
          />{" "}
          In the clinic
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" value="online" className="size-4 accent-teal-600" {...register("consultationTypes")} />{" "}
          Online
        </label>
        {e.consultationTypes?.message ? (
          <p className="text-sm text-coral-600" role="alert">
            {e.consultationTypes.message}
          </p>
        ) : null}
      </fieldset>
      {formError ? (
        <FormAlert tone="error" className="sm:col-span-2">
          {formError}
        </FormAlert>
      ) : null}
      {formMessage && !isDirty ? (
        <FormAlert tone="success" className="sm:col-span-2">
          {formMessage}
        </FormAlert>
      ) : null}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={!hydrated || pending}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
