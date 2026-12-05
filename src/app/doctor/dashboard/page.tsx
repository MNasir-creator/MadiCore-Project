import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Inbox } from "lucide-react";
import { DoctorAppointmentCard } from "@/components/doctor/appointment-card";
import { ActionButton } from "@/components/portal/action-controls";
import { MetricTile } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDateTime } from "@/lib/format";
import { getDoctorDashboard } from "@/services/doctors/portal";
import { setAppointmentStatus } from "../actions";

export const metadata: Metadata = { title: "Today" };

export default async function DoctorDashboardPage() {
  const doctorId = await requireDoctorId();
  const d = await getDoctorDashboard(doctorId);

  return (
    <>
      <PortalHeading title="Today" lead="Your schedule, pending requests and this month's work." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile label="Appointments today" value={d.today.length} />
        <MetricTile label="Pending requests" value={d.pendingCount} />
        <MetricTile label="Consultations this month" value={d.consultationsThisMonth} />
        <MetricTile
          label="Patients under care"
          value={d.patientCount}
          hint={
            d.draftPrescriptions
              ? `${d.draftPrescriptions} draft prescription${d.draftPrescriptions === 1 ? "" : "s"}`
              : undefined
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Today's schedule"
            action={
              <Link
                href="/doctor/appointments"
                className="shrink-0 text-sm font-semibold text-teal-600 hover:underline"
              >
                Open calendar
              </Link>
            }
          />
          {d.today.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No appointments today"
              description="New bookings appear here in time order."
            />
          ) : (
            <ul className="grid gap-3">
              {d.today.map((a) => (
                <DoctorAppointmentCard key={a.id} appointment={a} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Pending requests" description="Patients are waiting for you to confirm." />
          {d.pending.length === 0 ? (
            <div className="flex items-center gap-3 rounded-control bg-apricot-50 px-4 py-5 text-sm text-ink-600">
              <Inbox className="size-5 shrink-0 text-apricot-700" aria-hidden="true" />
              No requests waiting for you.
            </div>
          ) : (
            <ul className="grid gap-3">
              {d.pending.map((p) => (
                <li key={p.id} className="rounded-control border border-line p-3 text-sm">
                  <p className="font-semibold">{p.patient?.name ?? "Patient"}</p>
                  <p className="text-ink-600">
                    {formatClinicDateTime(p.starts_at)}, {p.appointment_type === "online" ? "online" : "in clinic"}
                  </p>
                  {p.reason_for_visit ? <p className="mt-1">{p.reason_for_visit}</p> : null}
                  <div className="mt-2">
                    <ActionButton
                      action={setAppointmentStatus}
                      payload={{ appointmentId: p.id, status: "confirmed" }}
                      variant="primary"
                    >
                      Confirm
                    </ActionButton>
                  </div>
                </li>
              ))}
              {d.pendingCount > d.pending.length ? (
                <li>
                  <Link
                    href="/doctor/appointments?view=week&status=pending"
                    className="text-sm font-semibold text-teal-700 hover:underline"
                  >
                    See all {d.pendingCount} requests
                  </Link>
                </li>
              ) : null}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
