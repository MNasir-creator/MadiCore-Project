import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, Stethoscope } from "lucide-react";
import { AppointmentStatus } from "@/components/patient/appointment-status";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDate, formatClinicDateTime } from "@/lib/format";
import { getConsultationQueue } from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Consultations" };

export default async function DoctorConsultationsPage() {
  const doctorId = await requireDoctorId();
  const { waiting, recent } = await getConsultationQueue(doctorId);
  return (
    <>
      <PortalHeading
        title="Consultations"
        lead="Record diagnosis, notes and plan for each visit. Patients can read the diagnosis and plan."
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="Visits without notes" description="Confirmed visits that have started or finished." />
          {waiting.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="All caught up" description="Every visit so far has notes." />
          ) : (
            <ul className="divide-y divide-line text-sm">
              {waiting.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-semibold">{a.patient?.name ?? "Patient"}</span>
                    <span className="block text-ink-600">{formatClinicDateTime(a.starts_at)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <AppointmentStatus status={a.status} />
                    <Link
                      href={`/doctor/consultations/${a.id}`}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      Write notes
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Recent consultations" />
          {recent.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="No consultations yet"
              description="Saved consultations are listed here."
            />
          ) : (
            <ul className="divide-y divide-line text-sm">
              {recent.map((c) => (
                <li key={c.id} className="py-2.5">
                  <Link
                    href={`/doctor/consultations/${c.appointment_id}`}
                    className="font-semibold text-teal-700 hover:underline"
                  >
                    {c.patient?.name ?? "Patient"}
                  </Link>
                  <span className="text-ink-600"> · {formatClinicDate(c.consultation_date)}</span>
                  <span className="block">{c.diagnosis ?? "No diagnosis recorded"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
