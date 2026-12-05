"use client";

import { SlotPicker, type PickerSlot } from "./slot-picker";
import { bookAppointment, rescheduleAppointment } from "@/app/patient/actions";

type VisitType = "in_person" | "online";

export function BookingForm(props: {
  doctorId: string;
  doctorSlug: string;
  slots: PickerSlot[];
  offeredTypes: VisitType[];
  clinicLabel?: string;
}) {
  return (
    <SlotPicker
      slots={props.slots}
      offeredTypes={props.offeredTypes}
      clinicLabel={props.clinicLabel}
      askReason
      submitLabel="Confirm booking"
      onSubmit={(startsAt, type, reason) =>
        bookAppointment({ doctorId: props.doctorId, doctorSlug: props.doctorSlug, startsAt, type, reason })
      }
    />
  );
}

export function RescheduleForm(props: { appointmentId: string; slots: PickerSlot[]; type: VisitType }) {
  return (
    <SlotPicker
      slots={props.slots}
      offeredTypes={[props.type]}
      fixedType={props.type}
      submitLabel="Move appointment"
      onSubmit={(startsAt) => rescheduleAppointment({ appointmentId: props.appointmentId, startsAt })}
    />
  );
}
