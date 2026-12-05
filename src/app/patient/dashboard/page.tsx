import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CalendarDays, FileText, Pill, Receipt, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPanel } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";
import { getAuthContext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Overview" };

export default async function PatientDashboardPage() {
  const ctx = await getAuthContext();
  const firstName = ctx?.fullName.split(/\s+/)[0];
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
        <DashboardPanel
          className="xl:col-span-2"
          title="Upcoming appointments"
          description="Times shown in Pakistan Standard Time"
          icon={CalendarDays}
          empty="No upcoming appointments. When you book a consultation it appears here with the clinic location or online joining instructions."
          href="/patient/appointments"
        />
        <DashboardPanel title="Notifications" icon={Bell} empty="You're all caught up." href="/patient/notifications" />
        <DashboardPanel
          title="Recent prescriptions"
          icon={Pill}
          empty="Prescriptions your doctor finalises will be listed here for download."
          href="/patient/prescriptions"
        />
        <DashboardPanel
          title="Medical history"
          icon={FileText}
          empty="Consultation summaries, diagnoses and lab reports from your visits will build up here."
          href="/patient/records"
        />
        <DashboardPanel title="Outstanding invoices" icon={Receipt} empty="Nothing to pay." href="/patient/invoices" />
      </div>
    </>
  );
}
