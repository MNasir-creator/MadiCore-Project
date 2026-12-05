import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { DoctorAppointmentCard } from "@/components/doctor/appointment-card";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { requireDoctorId } from "@/lib/auth/doctor";
import { clinicToday, dayOfWeek } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  addDays,
  getDoctorAppointments,
  karachiMidnight,
  type AppointmentStatus,
  type DoctorAppointment,
} from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Calendar" };

const VIEWS = ["day", "week", "month"] as const;
type View = (typeof VIEWS)[number];
const FILTERS: { value: string; label: string; statuses?: AppointmentStatus[] }[] = [
  { value: "active", label: "Active", statuses: ["pending", "confirmed", "checked_in", "completed"] },
  { value: "pending", label: "Pending", statuses: ["pending"] },
  { value: "confirmed", label: "Confirmed", statuses: ["confirmed", "checked_in"] },
  { value: "completed", label: "Completed", statuses: ["completed"] },
  { value: "cancelled", label: "Cancelled or missed", statuses: ["cancelled", "no_show"] },
  { value: "all", label: "All" },
];

const longDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const keyOf = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" });
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function rangeFor(view: View, date: string) {
  if (view === "day") return { start: date, end: addDays(date, 1) };
  if (view === "week") {
    const monday = addDays(date, -((dayOfWeek(date) + 6) % 7));
    return { start: monday, end: addDays(monday, 7) };
  }
  const first = `${date.slice(0, 8)}01`;
  const next = utc(first);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { start: first, end: next.toISOString().slice(0, 10) };
}

function shift(view: View, date: string, dir: 1 | -1) {
  if (view === "day") return addDays(date, dir);
  if (view === "week") return addDays(date, 7 * dir);
  const d = utc(`${date.slice(0, 8)}01`);
  d.setUTCMonth(d.getUTCMonth() + dir);
  return d.toISOString().slice(0, 10);
}

export default async function DoctorCalendarPage({ searchParams }: PageProps<"/doctor/appointments">) {
  const doctorId = await requireDoctorId();
  const sp = await searchParams;
  const today = clinicToday();
  const view: View = VIEWS.includes(one(sp.view) as View) ? (one(sp.view) as View) : "week";
  const rawDate = one(sp.date);
  const date = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && !Number.isNaN(Date.parse(rawDate)) ? rawDate : today;
  const filter = FILTERS.find((f) => f.value === one(sp.status)) ?? FILTERS[0]!;

  const { start, end } = rangeFor(view, date);
  const list = await getDoctorAppointments(doctorId, karachiMidnight(start), karachiMidnight(end), filter.statuses);

  const byDay = new Map<string, DoctorAppointment[]>();
  for (const a of list) {
    const k = keyOf.format(new Date(a.starts_at));
    byDay.set(k, [...(byDay.get(k) ?? []), a]);
  }

  const href = (p: { view?: View; date?: string; status?: string }) => {
    const q = new URLSearchParams({ view: p.view ?? view, date: p.date ?? date, status: p.status ?? filter.value });
    return `/doctor/appointments?${q}`;
  };
  const title =
    view === "day"
      ? longDay.format(utc(start))
      : view === "week"
        ? `${shortDay.format(utc(start))} – ${shortDay.format(utc(addDays(end, -1)))}`
        : monthName.format(utc(start));

  return (
    <>
      <PortalHeading
        title="Calendar"
        lead="All times are Pakistan time. Confirm requests, check patients in and record visits."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Calendar view" className="flex rounded-control border border-line bg-paper p-1">
          {VIEWS.map((v) => (
            <Link
              key={v}
              href={href({ view: v })}
              aria-current={v === view ? "page" : undefined}
              className={cn(
                "rounded-[calc(var(--radius-control)-4px)] px-3 py-1.5 text-sm font-semibold capitalize",
                v === view ? "bg-teal-600 text-white" : "text-ink-700 hover:bg-apricot-100",
              )}
            >
              {v}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Previous">
            <Link href={href({ date: shift(view, date, -1) })}>
              <ChevronLeft aria-hidden="true" />
            </Link>
          </Button>
          <p className="min-w-44 text-center font-semibold" aria-live="polite">
            {title}
          </p>
          <Button asChild variant="outline" size="icon" aria-label="Next">
            <Link href={href({ date: shift(view, date, 1) })}>
              <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
          {date !== today ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={href({ date: today })}>Today</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <nav aria-label="Filter by status" className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={href({ status: f.value })}
            aria-current={f.value === filter.value ? "true" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-semibold",
              f.value === filter.value
                ? "border-teal-600 bg-teal-50 text-teal-700"
                : "border-line bg-paper text-ink-700 hover:border-apricot-300",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {view === "month" ? (
        <MonthGrid
          start={start}
          end={end}
          today={today}
          byDay={byDay}
          dayHref={(d) => href({ view: "day", date: d })}
        />
      ) : list.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Nothing scheduled"
          description={`No ${filter.value === "all" ? "" : filter.label.toLowerCase() + " "}appointments in this ${view}.`}
        />
      ) : (
        <div className="grid gap-6">
          {[...byDay.entries()].map(([day, items]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="mb-2 font-semibold">
                {longDay.format(utc(day))}
                {day === today ? <span className="ml-2 text-sm text-teal-700">Today</span> : null}
              </h2>
              <ul className="grid gap-3">
                {items.map((a) => (
                  <DoctorAppointmentCard key={a.id} appointment={a} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function MonthGrid({
  start,
  end,
  today,
  byDay,
  dayHref,
}: {
  start: string;
  end: string;
  today: string;
  byDay: Map<string, DoctorAppointment[]>;
  dayHref: (d: string) => string;
}) {
  const lead = (dayOfWeek(start) + 6) % 7; // Monday-first
  const days: string[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) days.push(d);
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[560px] grid-cols-7 gap-1.5">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} aria-hidden="true" className="px-2 pb-1 text-xs font-semibold text-ink-600">
            {d}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`pad-${i}`} aria-hidden="true" />
        ))}
        {days.map((d) => {
          const items = byDay.get(d) ?? [];
          const pending = items.filter((a) => a.status === "pending").length;
          return (
            <Link
              key={d}
              href={dayHref(d)}
              aria-label={`${longDay.format(utc(d))}: ${items.length} appointment${items.length === 1 ? "" : "s"}${pending ? `, ${pending} pending` : ""}`}
              className={cn(
                "min-h-20 rounded-control border p-2 text-sm transition-colors hover:border-teal-600",
                d === today ? "border-teal-600 bg-teal-50" : "border-line bg-paper",
              )}
            >
              <span className="font-semibold tabular-nums">{Number(d.slice(8))}</span>
              {items.length ? (
                <span className="mt-1 block text-xs">
                  {items.length} visit{items.length === 1 ? "" : "s"}
                  {pending ? <span className="block font-semibold text-apricot-700">{pending} pending</span> : null}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
