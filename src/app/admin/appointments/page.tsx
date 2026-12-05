import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, FlaskConical, MapPin, Video } from "lucide-react";
import { AppointmentStatus } from "@/components/patient/appointment-status";
import { ActionButton, ReasonAction } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { requireAdminSection } from "@/lib/auth/staff";
import { clinicToday, formatClinicDate, formatClinicTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { addDays, karachiMidnight } from "@/services/doctors/portal";
import { listAppointments, type AppointmentStatus as Status } from "@/services/admin/operations";
import { staffCancelAppointment, staffSetAppointmentStatus } from "../actions";

export const metadata: Metadata = { title: "Appointments" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const RANGES = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "upcoming", label: "Next 7 days" },
  { value: "later", label: "All upcoming" },
  { value: "past", label: "Last 7 days" },
] as const;
const STATUSES: { value: string; label: string; statuses: Status[] | null }[] = [
  { value: "all", label: "All", statuses: null },
  { value: "pending", label: "Awaiting confirmation", statuses: ["pending"] },
  { value: "active", label: "Confirmed / checked in", statuses: ["confirmed", "checked_in"] },
  { value: "done", label: "Completed", statuses: ["completed"] },
  { value: "cancelled", label: "Cancelled / missed", statuses: ["cancelled", "no_show"] },
];

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "rounded-full border px-3 py-1 text-sm font-semibold",
        active
          ? "border-teal-600 bg-teal-50 text-teal-700"
          : "border-line bg-paper text-ink-700 hover:border-apricot-300",
      )}
    >
      {children}
    </Link>
  );
}

export default async function AdminAppointmentsPage({ searchParams }: PageProps<"/admin/appointments">) {
  await requireAdminSection("appointments");
  const sp = await searchParams;
  const range = RANGES.find((r) => r.value === first(sp.range))?.value ?? "today";
  const status = STATUSES.find((s) => s.value === first(sp.status)) ?? STATUSES[0]!;
  const demo = first(sp.demo) === "1";
  const today = clinicToday();
  const [from, to] =
    range === "today"
      ? [today, addDays(today, 1)]
      : range === "tomorrow"
        ? [addDays(today, 1), addDays(today, 2)]
        : range === "upcoming"
          ? [today, addDays(today, 8)]
          : range === "later"
            ? [today, addDays(today, 61)]
            : [addDays(today, -7), addDays(today, 1)];
  const rows = await listAppointments(karachiMidnight(from), karachiMidnight(to), status.statuses, demo);
  const href = (p: Record<string, string>) =>
    `/admin/appointments?${new URLSearchParams({ range, status: status.value, ...(demo ? { demo: "1" } : {}), ...p })}`;

  return (
    <>
      <PortalHeading
        title="Appointments"
        lead="The clinic schedule across all doctors. Front-desk staff can check patients in, mark visits and cancel."
      />
      <nav aria-label="Period" className="mb-3 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <Chip key={r.value} href={href({ range: r.value })} active={r.value === range}>
            {r.label}
          </Chip>
        ))}
      </nav>
      <nav aria-label="Status" className="mb-3 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <Chip key={s.value} href={href({ status: s.value })} active={s.value === status.value}>
            {s.label}
          </Chip>
        ))}
      </nav>
      <p className="mb-5 text-sm">
        <Link href={href({ demo: demo ? "0" : "1" })} className="font-semibold text-teal-700 hover:underline">
          {demo ? "Hide bookings with demo doctors" : "Include bookings with demo doctors"}
        </Link>
      </p>

      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No appointments" description="Nothing matches this period and status." />
      ) : (
        <ul className="grid gap-3">
          {rows.map((a) => {
            const clinic = a.clinic_locations as { name: string } | null;
            return (
              <li key={a.id} className="rounded-control border border-line bg-paper p-4 shadow-panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-4">
                    <p className="w-24 shrink-0 font-display text-lg font-bold whitespace-nowrap tabular-nums">
                      {formatClinicTime(a.starts_at)}
                      <span className="block text-xs font-normal text-ink-600">{formatClinicDate(a.starts_at)}</span>
                    </p>
                    <div className="text-sm">
                      <p className="text-base font-semibold">{a.patient?.name ?? "Patient"}</p>
                      <p className="text-ink-600">{a.patient?.phone ?? "No phone"}</p>
                      <p className="mt-1">
                        with <span className="font-semibold">{a.doctorName}</span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-ink-600">
                        {a.appointment_type === "online" ? (
                          <>
                            <Video className="size-3.5" aria-hidden="true" /> Online
                          </>
                        ) : (
                          <>
                            <MapPin className="size-3.5" aria-hidden="true" /> {clinic?.name ?? "Clinic"}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AppointmentStatus status={a.status} />
                    {a.is_demo ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-apricot-100 px-2.5 py-0.5 text-xs font-semibold text-apricot-700">
                        <FlaskConical className="size-3.5" aria-hidden="true" /> Demo
                      </span>
                    ) : null}
                  </div>
                </div>
                {["pending", "confirmed", "checked_in"].includes(a.status) ? (
                  <div className="mt-3 flex flex-wrap items-start gap-2 border-t border-line pt-3">
                    {a.status === "confirmed" && a.canProgress ? (
                      <ActionButton
                        action={staffSetAppointmentStatus}
                        payload={{ appointmentId: a.id, status: "checked_in" }}
                        variant="primary"
                      >
                        Check in
                      </ActionButton>
                    ) : null}
                    {a.status === "checked_in" ? (
                      <ActionButton
                        action={staffSetAppointmentStatus}
                        payload={{ appointmentId: a.id, status: "completed" }}
                      >
                        Mark completed
                      </ActionButton>
                    ) : null}
                    {a.status === "confirmed" && a.canProgress ? (
                      <ActionButton
                        action={staffSetAppointmentStatus}
                        payload={{ appointmentId: a.id, status: "no_show" }}
                        variant="ghost"
                        confirm="Mark this patient as not attending?"
                      >
                        Did not attend
                      </ActionButton>
                    ) : null}
                    {a.status !== "checked_in" ? (
                      <ReasonAction
                        action={staffCancelAppointment}
                        payload={{ appointmentId: a.id }}
                        trigger="Cancel"
                        label="Reason (the patient and doctor will see this)"
                        submitLabel="Cancel appointment"
                      />
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
