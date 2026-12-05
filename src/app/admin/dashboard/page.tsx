import type { Metadata } from "next";
import { BarChart3, Boxes, ShieldCheck } from "lucide-react";
import { DashboardPanel, MetricTile } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";

export const metadata: Metadata = { title: "Overview" };

const groups: { title: string; metrics: string[] }[] = [
  { title: "People", metrics: ["Patients", "Registered doctors", "Verified doctors", "Pending applications"] },
  { title: "Appointments", metrics: ["Today", "All time", "Completed", "Cancelled"] },
  { title: "Finance and stock", metrics: ["Revenue (PKR)", "Outstanding (PKR)", "Medicines", "Low stock", "Expired"] },
];

export default function AdminDashboardPage() {
  return (
    <>
      <PortalHeading
        title="Clinic overview"
        lead="Every figure here is an aggregate computed by the database. Until the database is connected, figures show a dash."
      />
      <div className="grid gap-6">
        {groups.map((g) => (
          <section key={g.title} aria-labelledby={`g-${g.title}`}>
            <h2 id={`g-${g.title}`} className="mb-3 text-base font-semibold text-ink-700">
              {g.title}
            </h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
              {g.metrics.map((m) => (
                <MetricTile key={m} label={m} value={null} />
              ))}
            </div>
          </section>
        ))}
        <div className="grid gap-5 xl:grid-cols-3">
          <DashboardPanel
            className="xl:col-span-2"
            title="Trends"
            description="Appointments, revenue and registrations by month"
            icon={BarChart3}
            empty="Charts render from aggregate queries in phase 8."
            href="/admin/analytics"
          />
          <DashboardPanel
            title="Doctor applications"
            icon={ShieldCheck}
            empty="No applications waiting for review."
            href="/admin/doctors"
          />
          <DashboardPanel
            title="Stock alerts"
            icon={Boxes}
            empty="Low-stock and expiring batches will be flagged here."
            href="/admin/inventory"
          />
        </div>
      </div>
    </>
  );
}
