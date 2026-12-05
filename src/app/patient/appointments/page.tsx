import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, History } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { AppointmentItem } from "@/components/patient/appointment-item";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { CHANGE_WINDOW_HOURS, getMyAppointments } from "@/services/patients/queries";

export const metadata: Metadata = { title: "Appointments" };

const WINDOW_HOURS = CHANGE_WINDOW_HOURS;

export default async function PatientAppointmentsPage({ searchParams }: PageProps<"/patient/appointments">) {
  const [{ upcoming, past }, sp] = await Promise.all([getMyAppointments(), searchParams]);

  return (
    <>
      <PortalHeading
        title="Appointments"
        lead={`You can reschedule or cancel online up to ${WINDOW_HOURS} hours before an appointment.`}
        action={
          <Button asChild>
            <Link href="/find-doctor">Book appointment</Link>
          </Button>
        }
      />
      {sp.booked ? (
        <FormAlert tone="success" className="mb-5">
          Your appointment is booked. A confirmation is in your notifications.
        </FormAlert>
      ) : null}
      {sp.rescheduled ? (
        <FormAlert tone="success" className="mb-5">
          Your appointment has been moved.
        </FormAlert>
      ) : null}

      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" className="mb-3 text-lg font-bold">
          Upcoming
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming appointments"
            description="Find a doctor and pick a time that suits you."
            action={
              <Button asChild variant="outline">
                <Link href="/find-doctor">Find a doctor</Link>
              </Button>
            }
          />
        ) : (
          <ul className="grid gap-4">
            {upcoming.map((a) => (
              <AppointmentItem key={a.id} appointment={a} changeable windowHours={WINDOW_HOURS} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="past-heading" className="mt-10">
        <h2 id="past-heading" className="mb-3 text-lg font-bold">
          Past and cancelled
        </h2>
        {past.length === 0 ? (
          <EmptyState
            icon={History}
            title="Nothing here yet"
            description="Completed and cancelled visits will be listed here."
          />
        ) : (
          <ul className="grid gap-4">
            {past.map((a) => (
              <AppointmentItem key={a.id} appointment={a} changeable={false} windowHours={WINDOW_HOURS} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
