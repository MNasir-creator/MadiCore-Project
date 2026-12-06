"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import {
  prescriptionHeaderSchema,
  prescriptionItemSchema,
  type PrescriptionHeaderInput,
  type PrescriptionHeaderOutput,
  type PrescriptionItemInput,
  type PrescriptionItemOutput,
} from "@/lib/validation/doctor";
import { addPrescriptionItem, savePrescriptionHeader } from "@/app/doctor/actions";

export function PrescriptionHeaderForm({ defaults }: { defaults: PrescriptionHeaderInput }) {
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors: e, isDirty },
  } = useForm<PrescriptionHeaderInput, unknown, PrescriptionHeaderOutput>({
    resolver: zodResolver(prescriptionHeaderSchema),
    defaultValues: defaults,
  });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();
  return (
    <form
      method="post"
      noValidate
      className="grid gap-4"
      onSubmit={handleSubmit(() =>
        run(async () => {
          const values = getValues();
          const r = await savePrescriptionHeader(values);
          if (r.ok) reset(values); // the saved values become the new baseline
          return r;
        }),
      )}
    >
      <Field id="rx-diagnosis" label="Diagnosis" optional error={e.diagnosis?.message}>
        <Input {...fieldAria("rx-diagnosis", e.diagnosis?.message)} {...register("diagnosis")} />
      </Field>
      <Field id="rx-instructions" label="General instructions" optional error={e.instructions?.message}>
        <Textarea {...fieldAria("rx-instructions", e.instructions?.message)} rows={3} {...register("instructions")} />
      </Field>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      {formMessage && !isDirty ? <FormAlert tone="success">{formMessage}</FormAlert> : null}
      <div>
        <Button type="submit" variant="outline" size="sm" disabled={!hydrated || pending || !isDirty}>
          {pending ? "Saving…" : "Save details"}
        </Button>
      </div>
    </form>
  );
}

const ROUTES = ["Oral", "Topical", "Inhaled", "Nasal", "Eye drops", "Ear drops", "Injection", "Rectal", "Sublingual"];

export interface CatalogueMedicine {
  name: string;
  generic_name: string | null;
  category: string | null;
  in_stock: boolean;
}

export function PrescriptionItemForm({
  prescriptionId,
  catalogue = [],
}: {
  prescriptionId: string;
  /** the clinic's medicine list: suggestions while typing, plus pharmacy availability */
  catalogue?: CatalogueMedicine[];
}) {
  const empty: PrescriptionItemInput = {
    prescriptionId,
    medicineName: "",
    dosage: "",
    frequency: "",
    route: "Oral",
    duration: "",
    instructions: "",
  };
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    control,
    formState: { errors: e },
  } = useForm<PrescriptionItemInput, unknown, PrescriptionItemOutput>({
    resolver: zodResolver(prescriptionItemSchema),
    defaultValues: empty,
  });
  const { pending, formError, run } = useServerActionForm(setError);
  const hydrated = useHydrated();
  const typed = (useWatch({ control, name: "medicineName" }) ?? "").trim().toLowerCase();
  const match = typed ? catalogue.find((m) => m.name.toLowerCase() === typed) : undefined;

  return (
    <form
      method="post"
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit(() =>
        run(async () => {
          const r = await addPrescriptionItem(getValues());
          if (r.ok) reset(empty);
          return r;
        }),
      )}
    >
      <Field
        id="medicineName"
        label="Medicine"
        error={e.medicineName?.message}
        hint={
          catalogue.length
            ? "Start typing to pick from the clinic's list, or write any medicine with its strength."
            : "Generic name and strength, e.g. Amoxicillin 500 mg"
        }
        className="sm:col-span-2"
      >
        <Input
          {...fieldAria("medicineName", e.medicineName?.message, "x")}
          autoComplete="off"
          list={catalogue.length ? "clinic-medicines" : undefined}
          {...register("medicineName")}
        />
      </Field>
      {catalogue.length ? (
        <datalist id="clinic-medicines">
          {catalogue.map((m) => (
            <option key={m.name} value={m.name}>
              {m.in_stock ? "In clinic pharmacy" : "Not in stock at the clinic"}
            </option>
          ))}
        </datalist>
      ) : null}
      {match ? (
        <p
          className={`-mt-2 text-sm font-semibold sm:col-span-2 ${match.in_stock ? "text-pulse-700" : "text-apricot-700"}`}
          aria-live="polite"
        >
          {match.in_stock
            ? "Available at the clinic pharmacy."
            : "Not in stock at the clinic pharmacy right now. The patient may need to buy it elsewhere."}
        </p>
      ) : null}
      <Field id="dosage" label="Dose" error={e.dosage?.message}>
        <Input {...fieldAria("dosage", e.dosage?.message)} placeholder="1 capsule" {...register("dosage")} />
      </Field>
      <Field id="frequency" label="How often" error={e.frequency?.message}>
        <Input
          {...fieldAria("frequency", e.frequency?.message)}
          placeholder="Three times a day"
          {...register("frequency")}
        />
      </Field>
      <Field id="route" label="Route" error={e.route?.message}>
        <NativeSelect {...fieldAria("route", e.route?.message)} {...register("route")}>
          {ROUTES.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="duration" label="Duration" error={e.duration?.message}>
        <Input {...fieldAria("duration", e.duration?.message)} placeholder="7 days" {...register("duration")} />
      </Field>
      <Field
        id="itemInstructions"
        label="Instructions"
        optional
        error={e.instructions?.message}
        className="sm:col-span-2"
      >
        <Input
          {...fieldAria("itemInstructions", e.instructions?.message)}
          placeholder="After meals"
          {...register("instructions")}
        />
      </Field>
      {formError ? (
        <FormAlert tone="error" className="sm:col-span-2">
          {formError}
        </FormAlert>
      ) : null}
      <div className="sm:col-span-2">
        <Button type="submit" variant="secondary" disabled={!hydrated || pending}>
          {pending ? "Adding…" : "Add medicine"}
        </Button>
      </div>
    </form>
  );
}
