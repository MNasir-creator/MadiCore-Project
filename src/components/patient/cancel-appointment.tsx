"use client";

import { useState, useTransition } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { cancelAppointment } from "@/app/patient/actions";

export function CancelAppointment({ appointmentId }: { appointmentId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-coral-600 hover:bg-coral-50"
        onClick={() => setOpen(true)}
      >
        Cancel appointment
      </Button>
    );

  return (
    <div className="grid w-full gap-2 rounded-control border border-coral-600/20 bg-coral-50 p-3">
      <Label htmlFor={`cancel-${appointmentId}`}>Why are you cancelling?</Label>
      <Textarea
        id={`cancel-${appointmentId}`}
        rows={2}
        maxLength={500}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="bg-paper"
      />
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(undefined);
              const r = await cancelAppointment({ appointmentId, reason });
              if (!r.ok) setError(r.fieldErrors?.reason ?? r.error);
            })
          }
        >
          {pending ? "Cancelling…" : "Confirm cancellation"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Keep appointment
        </Button>
      </div>
    </div>
  );
}
