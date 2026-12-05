import type { Metadata } from "next";
import Link from "next/link";
import { ColumnChart } from "@/components/admin/charts";
import { MetricTile } from "@/components/portal/dashboard-panel";
import { PortalHeading } from "@/components/portal/portal-page";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireAdminSection } from "@/lib/auth/staff";
import { formatPKR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getOverview } from "@/services/admin/operations";

export const metadata: Metadata = { title: "Analytics" };

const PERIODS = [30, 90, 365] as const;
const short = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

/** Daily points folded into weeks when the period is long, so bars stay readable. */
function weekly<T extends { day: string }>(rows: T[], value: (r: T) => number) {
  const out = new Map<string, number>();
  for (const r of rows) {
    const d = new Date(`${r.day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const k = d.toISOString().slice(0, 10);
    out.set(k, (out.get(k) ?? 0) + value(r));
  }
  return [...out.entries()].map(([day, v]) => ({ day, v }));
}

export default async function AdminAnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  await requireAdminSection("analytics");
  const sp = await searchParams;
  const days = PERIODS.find((p) => String(p) === (Array.isArray(sp.days) ? sp.days[0] : sp.days)) ?? 30;
  const o = await getOverview(days);
  const byWeek = days > 30;
  const appts = o.appointments_by_day ?? [];
  const revenue = o.revenue_by_day ?? [];
  const apptSeries = byWeek
    ? weekly(appts, (r) => r.booked).map((r) => ({ period: `w/c ${short(r.day)}`, appointments: r.v }))
    : appts.map((r) => ({ period: short(r.day), appointments: r.booked }));
  const revSeries = byWeek
    ? weekly(revenue, (r) => Number(r.amount)).map((r) => ({ period: `w/c ${short(r.day)}`, amount: r.v }))
    : revenue.map((r) => ({ period: short(r.day), amount: Number(r.amount) }));
  const totalBooked = appts.reduce((s, r) => s + r.booked, 0);
  const completed = appts.reduce((s, r) => s + r.completed, 0);
  const lost = appts.reduce((s, r) => s + r.cancelled, 0);
  const demo = appts.reduce((s, r) => s + r.demo, 0);
  const collected = revenue.reduce((s, r) => s + Number(r.amount), 0);
  const vt = o.visit_types ?? {};

  return (
    <>
      <PortalHeading
        title="Analytics"
        lead="Trends from real clinic activity. Bookings with synthetic demonstration doctors are left out of the charts and counted separately."
      />
      <nav aria-label="Period" className="mb-5 flex gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/admin/analytics?days=${p}`}
            aria-current={p === days ? "true" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-semibold",
              p === days ? "border-teal-600 bg-teal-50 text-teal-700" : "border-line bg-paper text-ink-700",
            )}
          >
            {p === 365 ? "12 months" : `${p} days`}
          </Link>
        ))}
      </nav>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <MetricTile label="Appointments" value={totalBooked} hint="Real, not cancelled" />
        <MetricTile label="Completed" value={completed} />
        <MetricTile label="Cancelled or missed" value={lost} />
        <MetricTile label="Collected" value={formatPKR(collected)} />
        <MetricTile label="New patients" value={o.new_patients ?? 0} />
        <MetricTile label="Demo bookings" value={demo} hint="Not in the charts" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel>
          <PanelHeader title={`Appointments per ${byWeek ? "week" : "day"}`} />
          <ColumnChart data={apptSeries} xKey="period" yKey="appointments" label="appointments" />
        </Panel>
        <Panel>
          <PanelHeader title={`Payments collected per ${byWeek ? "week" : "day"}`} />
          <ColumnChart data={revSeries} xKey="period" yKey="amount" label="collected" money />
        </Panel>
        <Panel>
          <PanelHeader title="New patient registrations per week" />
          <ColumnChart
            data={(o.registrations_by_week ?? []).map((r) => ({ week: `w/c ${short(r.week)}`, patients: r.patients }))}
            xKey="week"
            yKey="patients"
            label="new patients"
          />
        </Panel>
        <Panel>
          <PanelHeader title="Bookings by specialty" description="Real bookings in this period and the next 60 days" />
          <ColumnChart
            data={(o.by_specialty ?? [])
              .filter((s) => s.real > 0)
              .map((s) => ({ specialty: s.specialty, bookings: s.real }))}
            xKey="specialty"
            yKey="bookings"
            label="bookings"
            horizontal
          />
        </Panel>
        <Panel>
          <PanelHeader title="Visit types" description="Real bookings in this period" />
          <div className="grid grid-cols-2 gap-3">
            <MetricTile label="In the clinic" value={vt.in_person ?? 0} />
            <MetricTile label="Online" value={vt.online ?? 0} />
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Most dispensed medicines" description="Units" />
          <ColumnChart
            data={(o.top_dispensed ?? []).map((d) => ({ medicine: d.medicine, units: Number(d.quantity) }))}
            xKey="medicine"
            yKey="units"
            label="units"
            horizontal
          />
        </Panel>
      </div>
    </>
  );
}
