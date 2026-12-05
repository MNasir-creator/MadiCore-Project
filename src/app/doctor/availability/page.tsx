import type { Metadata } from "next";
import { CalendarClock } from "lucide-react";
import { AvailabilityForm, TimeOffForm } from "@/components/doctor/availability-forms";
import { ActionButton } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { clinicToday, DAY_NAMES, formatClinicDate, formatClockTime } from "@/lib/format";
import { getAvailabilityEditor } from "@/services/doctors/portal";
import { deleteAvailability, deleteTimeOff, toggleAvailability } from "../actions";

export const metadata: Metadata = { title: "Availability" };

export default async function DoctorAvailabilityPage() {
  const doctorId = await requireDoctorId();
  const { blocks, timeOff, clinics } = await getAvailabilityEditor(doctorId);
  const today = clinicToday();

  return (
    <>
      <PortalHeading
        title="Availability"
        lead="Your weekly opening hours in Pakistan time. Patients can book any free slot up to 60 days ahead. Changes don't affect existing bookings."
      />
      <div className="grid gap-5 xl:grid-cols-5">
        <Panel className="xl:col-span-3">
          <PanelHeader title="Weekly hours" />
          {blocks.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No hours yet"
              description="Add at least one block of hours so patients can book you. An administrator publishes your profile once you're ready."
            />
          ) : (
            <ul className="divide-y divide-line">
              {blocks.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className={b.is_active ? undefined : "text-ink-500 line-through"}>
                    <span className="font-semibold">{DAY_NAMES[b.day_of_week]}</span>{" "}
                    {formatClockTime(b.start_time.slice(0, 5))} – {formatClockTime(b.end_time.slice(0, 5))}
                    <span className="block text-ink-600">
                      {b.consultation_type === "online"
                        ? "Online"
                        : ((b.clinic_locations as { name: string } | null)?.name ?? "Clinic")}
                      {" · "}
                      {b.slot_duration_minutes}-minute appointments
                    </span>
                  </span>
                  <span className="flex flex-wrap items-start gap-2">
                    {!b.is_active ? <Badge tone="outline">Paused</Badge> : null}
                    <ActionButton action={toggleAvailability} payload={{ id: b.id }} variant="ghost">
                      {b.is_active ? "Pause" : "Resume"}
                    </ActionButton>
                    <ActionButton
                      action={deleteAvailability}
                      payload={{ id: b.id }}
                      variant="ghost"
                      className="text-coral-600 hover:bg-coral-50"
                      confirm="Remove these hours?"
                    >
                      Remove
                    </ActionButton>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 border-t border-line pt-6">
            <h3 className="mb-4 font-semibold">Add hours</h3>
            <AvailabilityForm clinics={clinics.map((c) => ({ id: c.id, name: c.name }))} />
          </div>
        </Panel>

        <Panel className="xl:col-span-2">
          <PanelHeader title="Time off" description="Whole days when you can't see patients." />
          {timeOff.length === 0 ? (
            <p className="mb-5 text-sm text-ink-600">No time off planned.</p>
          ) : (
            <ul className="mb-5 divide-y divide-line">
              {timeOff.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    <span className="font-semibold">
                      {formatClinicDate(t.starts_at)}
                      {formatClinicDate(t.starts_at) !== formatClinicDate(new Date(Date.parse(t.ends_at) - 1)) ? (
                        <> – {formatClinicDate(new Date(Date.parse(t.ends_at) - 1))}</>
                      ) : null}
                    </span>
                    {t.reason ? <span className="block text-ink-600">{t.reason}</span> : null}
                  </span>
                  <ActionButton
                    action={deleteTimeOff}
                    payload={{ id: t.id }}
                    variant="ghost"
                    confirm="Remove this time off?"
                  >
                    Remove
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          <TimeOffForm today={today} />
        </Panel>
      </div>
    </>
  );
}
