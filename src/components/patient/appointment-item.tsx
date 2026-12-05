import Link from "next/link";
import { FlaskConical, MapPin, Video } from "lucide-react";
import { AppointmentStatus } from "./appointment-status";
import { CancelAppointment } from "./cancel-appointment";
import { Button } from "@/components/ui/button";
import { formatClinicDateTime } from "@/lib/format";
import type { MyAppointment } from "@/services/patients/queries";

export function AppointmentItem({
  appointment: a,
  changeable,
  windowHours,
}: {
  appointment: MyAppointment;
  changeable: boolean;
  windowHours: number;
}) {
  const clinic = a.clinic_locations as { name: string; city: string; area: string; is_demo: boolean } | null;
  const active = a.status === "pending" || a.status === "confirmed";

  return (
    <li className="rounded-panel border border-line bg-paper p-5 shadow-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-bold">{formatClinicDateTime(a.starts_at)}</p>
          <p className="mt-0.5">
            {a.doctor ? (
              <Link href={`/doctors/${a.doctor.slug}`} className="font-semibold text-teal-700 hover:underline">
                {a.doctor.name}
              </Link>
            ) : (
              "Doctor"
            )}
            {a.doctor ? <span className="text-ink-600">, {a.doctor.title}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AppointmentStatus status={a.status} />
          {a.is_demo ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-apricot-100 px-2.5 py-0.5 text-xs font-semibold text-apricot-700">
              <FlaskConical className="size-3.5" aria-hidden="true" /> Demo booking
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex gap-2 text-sm">
        {a.appointment_type === "online" ? (
          <>
            <Video className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden="true" />
            <p>
              Online consultation.{" "}
              {a.meeting_url ? (
                <a
                  href={a.meeting_url}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="font-semibold text-teal-700 underline"
                >
                  Join the secure video call
                </a>
              ) : (
                <span className="text-ink-600">
                  The joining link appears here once the clinic&apos;s video service is set up. Until then the clinic
                  will contact you by phone.
                </span>
              )}
            </p>
          </>
        ) : (
          <>
            <MapPin className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden="true" />
            <p>
              {clinic ? `${clinic.name}, ${clinic.area}, ${clinic.city}` : "Clinic visit"}. Please arrive 10 minutes
              early.
            </p>
          </>
        )}
      </div>
      {a.reason_for_visit ? <p className="mt-2 text-sm text-ink-600">Reason: {a.reason_for_visit}</p> : null}
      {a.status === "cancelled" && a.cancellation_reason ? (
        <p className="mt-2 text-sm text-ink-600">Cancelled: {a.cancellation_reason}</p>
      ) : null}

      {changeable && active ? (
        a.insideChangeWindow ? (
          <p className="mt-4 border-t border-line pt-3 text-sm text-ink-600">
            Less than {windowHours} hours to go, so changes must be made by phoning the clinic.
          </p>
        ) : (
          <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-3">
            <Button asChild variant="outline" size="sm">
              <Link href={`/patient/appointments/${a.id}/reschedule`}>Reschedule</Link>
            </Button>
            <CancelAppointment appointmentId={a.id} />
          </div>
        )
      ) : null}
    </li>
  );
}
