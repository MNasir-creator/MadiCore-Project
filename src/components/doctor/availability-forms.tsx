"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { useServerActionForm } from "@/hooks/use-server-action-form";
import { DAY_NAMES } from "@/lib/format";
import {
  availabilitySchema,
  timeOffSchema,
  type AvailabilityInput,
  type AvailabilityOutput,
  type TimeOffInput,
  type TimeOffOutput,
} from "@/lib/validation/doctor";
import { addAvailability, addTimeOff } from "@/app/doctor/actions";

export function AvailabilityForm({ clinics }: { clinics: { id: string; name: string }[] }) {
  const defaults: AvailabilityInput = {
    dayOfWeek: 1,
    startTime: "09:00",
    endTime: "13:00",
    slotMinutes: 20,
    consultationType: "in_person",
    clinicLocationId: clinics[0]?.id ?? "",
  };
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    control,
    formState: { errors: e },
  } = useForm<AvailabilityInput, unknown, AvailabilityOutput>({
    resolver: zodResolver(availabilitySchema),
    defaultValues: defaults,
  });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();
  const online = useWatch({ control, name: "consultationType" }) === "online";

  return (
    <form
      method="post"
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit(() => run(() => addAvailability(getValues())))}
    >
      <Field id="dayOfWeek" label="Day" error={e.dayOfWeek?.message}>
        <NativeSelect {...fieldAria("dayOfWeek", e.dayOfWeek?.message)} {...register("dayOfWeek")}>
          {DAY_NAMES.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="consultationType" label="Visit type" error={e.consultationType?.message}>
        <NativeSelect {...fieldAria("consultationType", e.consultationType?.message)} {...register("consultationType")}>
          <option value="in_person">In the clinic</option>
          <option value="online">Online</option>
        </NativeSelect>
      </Field>
      <Field id="startTime" label="From" error={e.startTime?.message}>
        <Input {...fieldAria("startTime", e.startTime?.message)} type="time" step={300} {...register("startTime")} />
      </Field>
      <Field id="endTime" label="Until" error={e.endTime?.message}>
        <Input {...fieldAria("endTime", e.endTime?.message)} type="time" step={300} {...register("endTime")} />
      </Field>
      <Field id="slotMinutes" label="Appointment length" error={e.slotMinutes?.message}>
        <NativeSelect {...fieldAria("slotMinutes", e.slotMinutes?.message)} {...register("slotMinutes")}>
          {[10, 15, 20, 30, 45, 60].map((m) => (
            <option key={m} value={m}>
              {m} minutes
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="clinicLocationId" label="Clinic" optional={online} error={e.clinicLocationId?.message}>
        <NativeSelect {...fieldAria("clinicLocationId", e.clinicLocationId?.message)} {...register("clinicLocationId")}>
          {online ? <option value="">No clinic (online)</option> : null}
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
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
          {pending ? "Saving…" : "Add hours"}
        </Button>
      </div>
    </form>
  );
}

export function TimeOffForm({ today }: { today: string }) {
  const empty: TimeOffInput = { startDate: "", endDate: "", reason: "" };
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors: e },
  } = useForm<TimeOffInput, unknown, TimeOffOutput>({ resolver: zodResolver(timeOffSchema), defaultValues: empty });
  const { pending, formError, formMessage, run } = useServerActionForm(setError);
  const hydrated = useHydrated();
  return (
    <form
      method="post"
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit(() =>
        run(async () => {
          const r = await addTimeOff(getValues());
          if (r.ok) reset(empty);
          return r;
        }),
      )}
    >
      <Field id="startDate" label="First day off" error={e.startDate?.message}>
        <Input {...fieldAria("startDate", e.startDate?.message)} type="date" min={today} {...register("startDate")} />
      </Field>
      <Field id="endDate" label="Last day off" error={e.endDate?.message}>
        <Input {...fieldAria("endDate", e.endDate?.message)} type="date" min={today} {...register("endDate")} />
      </Field>
      <Field
        id="reason"
        label="Note"
        optional
        error={e.reason?.message}
        hint="Only you and clinic staff see this."
        className="sm:col-span-2"
      >
        <Input {...fieldAria("reason", e.reason?.message, "x")} {...register("reason")} />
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
        <Button type="submit" variant="outline" disabled={!hydrated || pending}>
          {pending ? "Saving…" : "Add time off"}
        </Button>
      </div>
    </form>
  );
}
