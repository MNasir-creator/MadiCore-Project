import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarClock, PackageX, ShieldCheck, Wallet } from "lucide-react";
import { ColumnChart } from "@/components/admin/charts";
import { MetricTile } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireAdminSection } from "@/lib/auth/staff";
import { formatPKR } from "@/lib/format";
import { getOverview } from "@/services/admin/operations";

export const metadata: Metadata = { title: "Overview" };

const short = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

function Alert({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: typeof AlertTriangle;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 rounded-control border border-sun-100 bg-sun-50 px-4 py-3 text-sm font-semibold text-ink-900 hover:border-sun-300"
      >
        <Icon className="size-4 shrink-0 text-sun-700" aria-hidden="true" />
        {children}
      </Link>
    </li>
  );
}

export default async function AdminDashboardPage() {
  const ctx = await requireAdminSection("dashboard");
  const o = await getOverview(30);
  const roles = ctx.roles;
  const isAdmin = roles.includes("admin");
  const staff = isAdmin || roles.includes("receptionist");
  const pharm = isAdmin || roles.includes("pharmacist");

  const alerts: React.ReactNode[] = [];
  if (isAdmin && o.pending_applications)
    alerts.push(
      <Alert key="apps" href="/admin/doctors" icon={ShieldCheck}>
        {o.pending_applications} doctor application{o.pending_applications === 1 ? "" : "s"} waiting for review
      </Alert>,
    );
  if (staff && o.pending_confirmation)
    alerts.push(
      <Alert key="pending" href="/admin/appointments?status=pending&range=upcoming" icon={CalendarClock}>
        {o.pending_confirmation} booking{o.pending_confirmation === 1 ? "" : "s"} waiting for a doctor to confirm
      </Alert>,
    );
  if (pharm && o.low_stock)
    alerts.push(
      <Alert key="low" href="/admin/inventory?view=low" icon={AlertTriangle}>
        {o.low_stock} medicine{o.low_stock === 1 ? " is" : "s are"} at or below the reorder level
      </Alert>,
    );
  if (pharm && (o.expiring_30 || o.expired_with_stock))
    alerts.push(
      <Alert key="exp" href="/admin/inventory?view=expiry" icon={PackageX}>
        {o.expired_with_stock
          ? `${o.expired_with_stock} expired batch${o.expired_with_stock === 1 ? "" : "es"} to write off`
          : ""}
        {o.expired_with_stock && o.expiring_30 ? " · " : ""}
        {o.expiring_30 ? `${o.expiring_30} batch${o.expiring_30 === 1 ? "" : "es"} expiring within 30 days` : ""}
      </Alert>,
    );

  return (
    <>
      <PortalHeading
        title="Clinic overview"
        lead="Live figures from the clinic database. Bookings with synthetic demonstration doctors are counted separately."
      />

      {alerts.length ? <ul className="mb-6 grid gap-2 md:grid-cols-2">{alerts}</ul> : null}

      {staff ? (
        <>
          <section aria-labelledby="people" className="mb-6">
            <h2 id="people" className="mb-3 text-base font-semibold text-ink-700">
              People and bookings
            </h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <MetricTile label="Patients" value={o.patients ?? 0} hint={`${o.new_patients ?? 0} new in 30 days`} />
              <MetricTile
                label="Real doctors"
                value={o.real_doctors ?? 0}
                hint={`${o.listed_doctors ?? 0} listed in total`}
              />
              <MetricTile label="Demo doctors" value={o.demo_doctors ?? 0} hint="Synthetic profiles" />
              <MetricTile
                label="Appointments today"
                value={o.appointments_today ?? 0}
                hint={o.demo_appointments_today ? `plus ${o.demo_appointments_today} demo` : undefined}
              />
              <MetricTile label="Awaiting confirmation" value={o.pending_confirmation ?? 0} />
              <MetricTile label="Pending applications" value={o.pending_applications ?? 0} />
            </div>
          </section>
          <section aria-labelledby="money" className="mb-6">
            <h2 id="money" className="mb-3 text-base font-semibold text-ink-700">
              Money (PKR)
            </h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <MetricTile label="Collected this month" value={formatPKR(o.revenue_month ?? 0)} />
              <MetricTile
                label="Outstanding"
                value={formatPKR(o.outstanding ?? 0)}
                hint="Unpaid and part-paid invoices"
              />
            </div>
          </section>
        </>
      ) : null}

      {pharm ? (
        <section aria-labelledby="stock" className="mb-6">
          <h2 id="stock" className="mb-3 text-base font-semibold text-ink-700">
            Pharmacy stock
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricTile label="Medicines" value={o.medicines ?? 0} />
            <MetricTile label="Low stock" value={o.low_stock ?? 0} />
            <MetricTile label="Expiring in 30 days" value={o.expiring_30 ?? 0} hint="Batches with stock" />
            <MetricTile label="Stock value (cost)" value={formatPKR(o.stock_value ?? 0)} />
          </div>
        </section>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        {staff ? (
          <>
            <Panel>
              <PanelHeader
                title="Real appointments per day"
                description={`Last ${o.days} days, excluding cancelled and demo bookings`}
              />
              <ColumnChart
                data={(o.appointments_by_day ?? []).map((d) => ({ day: short(d.day), appointments: d.booked }))}
                xKey="day"
                yKey="appointments"
                label="appointments"
              />
            </Panel>
            <Panel>
              <PanelHeader
                title="Payments collected per day"
                description={`Last ${o.days} days, confirmed payments only`}
                action={<Wallet className="size-5 text-ink-400" aria-hidden="true" />}
              />
              <ColumnChart
                data={(o.revenue_by_day ?? []).map((d) => ({ day: short(d.day), amount: Number(d.amount) }))}
                xKey="day"
                yKey="amount"
                label="collected"
                money
              />
            </Panel>
          </>
        ) : null}
        {pharm ? (
          <Panel>
            <PanelHeader title="Most dispensed medicines" description={`Units, last ${o.days} days`} />
            <ColumnChart
              data={(o.top_dispensed ?? []).map((d) => ({ medicine: d.medicine, units: Number(d.quantity) }))}
              xKey="medicine"
              yKey="units"
              label="units"
              horizontal
            />
          </Panel>
        ) : null}
      </div>
    </>
  );
}
