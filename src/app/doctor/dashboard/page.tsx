import type { Metadata } from "next";
import { CalendarClock, CalendarDays, Inbox, Users } from "lucide-react";
import { DashboardPanel, MetricTile } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";

export const metadata: Metadata = { title: "Today" };

export default function DoctorDashboardPage() {
  return (
    <>
      <PortalHeading title="Today" lead="Your schedule, pending requests and recent patient activity." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile label="Appointments today" value={null} />
        <MetricTile label="Pending requests" value={null} />
        <MetricTile label="Consultations this month" value={null} />
        <MetricTile label="Patients under care" value={null} />
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <DashboardPanel
          className="xl:col-span-2"
          title="Today's schedule"
          icon={CalendarClock}
          empty="No appointments today. Confirmed bookings appear here in time order with patient name and visit type."
          href="/doctor/appointments"
          linkLabel="Open calendar"
        />
        <DashboardPanel
          title="Pending requests"
          icon={Inbox}
          empty="No requests waiting for you."
          href="/doctor/appointments"
        />
        <DashboardPanel
          className="xl:col-span-2"
          title="This week"
          icon={CalendarDays}
          empty="Your week view fills in from your availability and bookings."
          href="/doctor/availability"
          linkLabel="Edit availability"
        />
        <DashboardPanel
          title="Recent patient activity"
          icon={Users}
          empty="Messages and new records from your patients will show here."
          href="/doctor/patients"
        />
      </div>
    </>
  );
}
