import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RescheduleForm } from "@/components/booking/booking-forms";
import { PortalHeading } from "@/components/portal/portal-page";
import { Panel } from "@/components/ui/panel";
import { formatClinicDateTime } from "@/lib/format";
import { getAvailableSlots } from "@/services/appointments/slots";
import { getMyAppointment } from "@/services/patients/queries";

export const metadata: Metadata = { title: "Reschedule appointment" };

export default async function ReschedulePage({ params }: PageProps<"/patient/appointments/[id]/reschedule">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const appointment = await getMyAppointment(id);
  if (!appointment || !["pending", "confirmed"].includes(appointment.status)) notFound();
  const slots = await getAvailableSlots(appointment.doctor_id, 21, appointment.appointment_type);

  return (
    <>
      <Link
        href="/patient/appointments"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-600 hover:underline"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Back to appointments
      </Link>
      <PortalHeading
        title="Choose a new time"
        lead={`Currently ${formatClinicDateTime(appointment.starts_at)} with ${appointment.doctor?.name ?? "your doctor"}.`}
      />
      <Panel className="max-w-2xl">
        <RescheduleForm
          appointmentId={appointment.id}
          type={appointment.appointment_type}
          slots={slots.map((s) => ({ starts_at: s.starts_at, consultation_type: s.consultation_type }))}
        />
      </Panel>
    </>
  );
}
