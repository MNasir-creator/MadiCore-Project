"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { consultationSchema, type ConsultationInput, type ConsultationOutput } from "@/lib/validation/doctor";
import { saveConsultation } from "@/app/doctor/actions";

export function ConsultationForm({ defaults }: { defaults: ConsultationInput }) {
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors: e, isDirty },
  } = useForm<ConsultationInput, unknown, ConsultationOutput>({
    resolver: zodResolver(consultationSchema),
    defaultValues: defaults,
  });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();

  return (
    <form
      method="post"
      noValidate
      className="grid gap-5"
      onSubmit={handleSubmit(() =>
        run(async () => {
          const values = getValues();
          const r = await saveConsultation(values);
          if (r.ok) reset(values); // the saved values become the new baseline
          return r;
        }),
      )}
    >
      <Field id="diagnosis" label="Diagnosis" error={e.diagnosis?.message}>
        <Input {...fieldAria("diagnosis", e.diagnosis?.message)} {...register("diagnosis")} />
      </Field>
      <Field
        id="clinicalNotes"
        label="Clinical notes"
        optional
        error={e.clinicalNotes?.message}
        hint="History, examination findings, investigations."
      >
        <Textarea
          {...fieldAria("clinicalNotes", e.clinicalNotes?.message, "x")}
          rows={7}
          {...register("clinicalNotes")}
        />
      </Field>
      <Field
        id="treatmentPlan"
        label="Treatment plan"
        optional
        error={e.treatmentPlan?.message}
        hint="The patient can read this in their records."
      >
        <Textarea
          {...fieldAria("treatmentPlan", e.treatmentPlan?.message, "x")}
          rows={4}
          {...register("treatmentPlan")}
        />
      </Field>
      <Field id="followUpDate" label="Follow-up date" optional error={e.followUpDate?.message} className="max-w-xs">
        <Input {...fieldAria("followUpDate", e.followUpDate?.message)} type="date" {...register("followUpDate")} />
      </Field>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      {formMessage && !isDirty ? <FormAlert tone="success">{formMessage}</FormAlert> : null}
      <div>
        <Button type="submit" disabled={!hydrated || pending}>
          {pending ? "Saving…" : "Save consultation"}
        </Button>
      </div>
    </form>
  );
}
