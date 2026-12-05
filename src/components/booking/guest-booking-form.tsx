"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SlotPicker, type PickerSlot } from "./slot-picker";
import { bookAsGuest } from "@/app/(public)/doctors/[id]/guest-actions";

type VisitType = "in_person" | "online";

/** Booking for people without an account: name and mobile number, then a time. */
export function GuestBookingForm(props: {
  doctorId: string;
  doctorSlug: string;
  slots: PickerSlot[];
  offeredTypes: VisitType[];
  clinicLabel?: string;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <SlotPicker
      slots={props.slots}
      offeredTypes={props.offeredTypes}
      clinicLabel={props.clinicLabel}
      askReason
      submitLabel="Book without an account"
      beforeSubmit={
        <fieldset className="grid gap-4 rounded-control border border-sun-100 bg-sun-50 p-4">
          <legend className="sr-only">Who is the appointment for?</legend>
          <div className="grid gap-1.5">
            <Label htmlFor="guest-name">Patient&apos;s full name</Label>
            <Input
              id="guest-name"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              aria-invalid={errors.fullName ? true : undefined}
              aria-describedby={errors.fullName ? "guest-name-error" : undefined}
              className="bg-paper"
            />
            {errors.fullName ? (
              <p id="guest-name-error" role="alert" className="text-sm text-coral-600">
                {errors.fullName}
              </p>
            ) : null}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="guest-phone">Mobile number</Label>
            <Input
              id="guest-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="0300 1234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? "guest-phone-error" : "guest-phone-hint"}
              className="bg-paper"
            />
            {errors.phone ? (
              <p id="guest-phone-error" role="alert" className="text-sm text-coral-600">
                {errors.phone}
              </p>
            ) : (
              <p id="guest-phone-hint" className="text-sm text-ink-600">
                The clinic uses this to reach you about the visit.
              </p>
            )}
          </div>
        </fieldset>
      }
      onSubmit={async (startsAt, type, reason) => {
        setErrors({});
        const r = await bookAsGuest({
          doctorId: props.doctorId,
          doctorSlug: props.doctorSlug,
          startsAt,
          type,
          reason,
          fullName,
          phone,
        });
        if (r && !r.ok && r.fieldErrors) setErrors(r.fieldErrors);
        return r;
      }}
    />
  );
}
