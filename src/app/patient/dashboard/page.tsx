import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CalendarDays, FileText, Pill, Receipt, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { DashboardPanel } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";
import { AppointmentStatus } from "@/components/patient/appointment-status";
import { getAuthContext } from "@/lib/auth/session";
import { formatClinicDate, formatClinicDateTime, formatPKR } from "@/lib/format";
import {
  getMyAppointments,
  getMyInvoices,
  getMyNotifications,
  getMyPrescriptions,
  getMyRecords,
} from "@/services/patients/queries";

export const metadata: Metadata = { title: "Overview" };

function ViewAll({ href, label = "View all" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="shrink-0 text-sm font-semibold text-teal-600 hover:underline">
      {label}
    </Link>
  );
}

export default async function PatientDashboardPage() {
  const [ctx, appointments, notifications, prescriptions, records, invoices] = await Promise.all([
    getAuthContext(),
    getMyAppointments(),
    getMyNotifications(5),
    getMyPrescriptions(),
    getMyRecords(),
    getMyInvoices(),
  ]);
  const firstName = ctx?.fullName.split(/\s+/)[0];
  const upcoming = appointments.upcoming.slice(0, 3);
  const unread = notifications.filter((n) => !n.is_read);
  const open = invoices.filter((i) => i.payment_status === "unpaid" || i.payment_status === "partially_paid");
  const outstanding = open.reduce((s, i) => s + Number(i.total) - Number(i.amount_paid), 0);

  return (
    <>
      <PortalHeading
        title={firstName ? `Welcome, ${firstName}` : "Welcome"}
        lead="Book visits, follow up with your doctors and keep every document from your care in one place."
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/find-doctor">
                <Search aria-hidden="true" /> Find a doctor
              </Link>
            </Button>
            <Button asChild>
              <Link href="/find-doctor">
                <CalendarDays aria-hidden="true" /> Book appointment
              </Link>
            </Button>
          </div>
        }
      />
      <div className="grid gap-5 xl:grid-cols-3">
        {upcoming.length === 0 ? (
          <DashboardPanel
            className="xl:col-span-2"
            title="Upcoming appointments"
            description="Times shown in Pakistan Standard Time"
            icon={CalendarDays}
            empty="No upcoming appointments. When you book a consultation it appears here."
            href="/patient/appointments"
          />
        ) : (
          <Panel className="xl:col-span-2">
            <PanelHeader
              title="Upcoming appointments"
              description="Times shown in Pakistan Standard Time"
              action={<ViewAll href="/patient/appointments" />}
            />
            <ul className="grid gap-2">
              {upcoming.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-apricot-50 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold">{formatClinicDateTime(a.starts_at)}</p>
                    <p className="text-sm text-ink-600">
                      {a.doctor?.name ?? "Doctor"}, {a.appointment_type === "online" ? "online" : "in the clinic"}
                      {a.is_demo ? " (demo booking)" : ""}
                    </p>
                  </div>
                  <AppointmentStatus status={a.status} />
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {unread.length === 0 ? (
          <DashboardPanel
            title="Notifications"
            icon={Bell}
            empty="You're all caught up."
            href="/patient/notifications"
          />
        ) : (
          <Panel>
            <PanelHeader
              title="Notifications"
              description={`${unread.length} unread`}
              action={<ViewAll href="/patient/notifications" />}
            />
            <ul className="grid gap-2">
              {unread.slice(0, 4).map((n) => (
                <li key={n.id} className="rounded-control bg-teal-50 px-3 py-2">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-sm text-ink-700">{n.message}</p>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {prescriptions.length === 0 ? (
          <DashboardPanel
            title="Recent prescriptions"
            icon={Pill}
            empty="Prescriptions your doctor finalises will be listed here."
            href="/patient/prescriptions"
          />
        ) : (
          <Panel>
            <PanelHeader title="Recent prescriptions" action={<ViewAll href="/patient/prescriptions" />} />
            <ul className="grid gap-2 text-sm">
              {prescriptions.slice(0, 3).map((p) => (
                <li key={p.id} className="rounded-control bg-apricot-50 px-3 py-2">
                  <span className="font-semibold">{p.prescription_number}</span>, {p.doctor?.name ?? "your doctor"}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {records.consultations.length === 0 ? (
          <DashboardPanel
            title="Medical history"
            icon={FileText}
            empty="Consultation summaries and reports from your visits will build up here."
            href="/patient/records"
          />
        ) : (
          <Panel>
            <PanelHeader title="Medical history" action={<ViewAll href="/patient/records" />} />
            <ul className="grid gap-2 text-sm">
              {records.consultations.slice(0, 3).map((c) => (
                <li key={c.id} className="rounded-control bg-apricot-50 px-3 py-2">
                  {formatClinicDate(c.consultation_date)}, {records.doctors.get(c.doctor_id)?.name ?? "your doctor"}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {open.length === 0 ? (
          <DashboardPanel
            title="Outstanding invoices"
            icon={Receipt}
            empty="Nothing to pay."
            href="/patient/invoices"
          />
        ) : (
          <Panel>
            <PanelHeader title="Outstanding invoices" action={<ViewAll href="/patient/invoices" />} />
            <p className="font-display text-3xl font-bold">{formatPKR(outstanding)}</p>
            <p className="text-sm text-ink-600">
              across {open.length} {open.length === 1 ? "invoice" : "invoices"}. Pay at the clinic.
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
