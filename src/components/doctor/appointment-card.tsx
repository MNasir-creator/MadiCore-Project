import Link from "next/link";
import { FlaskConical, MapPin, Video } from "lucide-react";
import { AppointmentStatus } from "@/components/patient/appointment-status";
import { ActionButton, ReasonAction } from "@/components/portal/action-controls";
import { Button } from "@/components/ui/button";
import { formatClinicDate, formatClinicTime } from "@/lib/format";
import type { DoctorAppointment } from "@/services/doctors/portal";
import { cancelAsDoctor, setAppointmentStatus } from "@/app/doctor/actions";

/** One appointment with the actions that make sense for its status and time. */
export function DoctorAppointmentCard({
  appointment: a,
  showDate = false,
}: {
  appointment: DoctorAppointment;
  showDate?: boolean;
}) {
  const clinic = a.clinic_locations as { name: string; area: string; city: string; is_demo: boolean } | null;
  const canCancel = a.status === "pending" || a.status === "confirmed";
  const canNote = ["confirmed", "checked_in", "completed"].includes(a.status) && a.canProgress;

  return (
    <li className="rounded-control border border-line bg-paper p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-4">
          <p className="w-24 shrink-0 font-display text-lg font-bold whitespace-nowrap tabular-nums">
            {formatClinicTime(a.starts_at)}
            {showDate ? (
              <span className="block text-xs font-normal text-ink-600">{formatClinicDate(a.starts_at)}</span>
            ) : null}
          </p>
          <div>
            <Link href={`/doctor/patients/${a.patient_id}`} className="font-semibold text-teal-700 hover:underline">
              {a.patient?.name ?? "Patient"}
            </Link>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-600">
              {a.appointment_type === "online" ? (
                <>
                  <Video className="size-3.5" aria-hidden="true" /> Online
                </>
              ) : (
                <>
                  <MapPin className="size-3.5" aria-hidden="true" /> {clinic?.name ?? "Clinic"}
                </>
              )}
            </p>
            {a.reason_for_visit ? <p className="mt-1 text-sm">Reason: {a.reason_for_visit}</p> : null}
            {a.status === "cancelled" && a.cancellation_reason ? (
              <p className="mt-1 text-sm text-ink-600">Cancelled: {a.cancellation_reason}</p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <AppointmentStatus status={a.status} />
          {a.is_demo ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-apricot-100 px-2.5 py-0.5 text-xs font-semibold text-apricot-700">
              <FlaskConical className="size-3.5" aria-hidden="true" /> Demo
            </span>
          ) : null}
        </div>
      </div>

      {a.status !== "cancelled" && a.status !== "no_show" ? (
        <div className="mt-3 flex flex-wrap items-start gap-2 border-t border-line pt-3">
          {a.status === "pending" ? (
            <ActionButton
              action={setAppointmentStatus}
              payload={{ appointmentId: a.id, status: "confirmed" }}
              variant="primary"
            >
              Confirm
            </ActionButton>
          ) : null}
          {a.status === "confirmed" && a.canProgress ? (
            <ActionButton action={setAppointmentStatus} payload={{ appointmentId: a.id, status: "checked_in" }}>
              Check in
            </ActionButton>
          ) : null}
          {(a.status === "confirmed" || a.status === "checked_in") && a.canProgress ? (
            <ActionButton action={setAppointmentStatus} payload={{ appointmentId: a.id, status: "completed" }}>
              Mark completed
            </ActionButton>
          ) : null}
          {a.status === "confirmed" && a.canProgress ? (
            <ActionButton
              action={setAppointmentStatus}
              payload={{ appointmentId: a.id, status: "no_show" }}
              variant="ghost"
              confirm="Mark this patient as not attending?"
            >
              Did not attend
            </ActionButton>
          ) : null}
          {canNote ? (
            <Button asChild size="sm" variant={a.hasConsultation ? "outline" : "secondary"}>
              <Link href={`/doctor/consultations/${a.id}`}>
                {a.hasConsultation ? "Open consultation" : "Write consultation"}
              </Link>
            </Button>
          ) : null}
          {canCancel ? (
            <ReasonAction
              action={cancelAsDoctor}
              payload={{ appointmentId: a.id }}
              trigger="Cancel"
              label="Reason for the patient"
              submitLabel="Cancel appointment"
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
