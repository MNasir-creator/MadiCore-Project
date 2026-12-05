import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { AppointmentStatus } from "@/components/patient/appointment-status";
import { PortalHeading } from "@/components/portal/portal-page";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDate, formatClinicDateTime } from "@/lib/format";
import { getPatientChart } from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Patient" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function age(dob: string | null) {
  if (!dob) return null;
  const b = new Date(`${dob}T00:00:00Z`);
  const n = new Date();
  let a = n.getUTCFullYear() - b.getUTCFullYear();
  if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate()))
    a--;
  return a;
}

export default async function DoctorPatientPage({ params }: PageProps<"/doctor/patients/[id]">) {
  const doctorId = await requireDoctorId();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const chart = await getPatientChart(doctorId, id);
  if (!chart) notFound();
  const { patient: p, identity } = chart;
  const years = age(p.date_of_birth);

  return (
    <>
      <Link
        href="/doctor/patients"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> All patients
      </Link>
      <PortalHeading
        title={identity?.name ?? "Patient"}
        lead={
          [years != null ? `${years} years` : null, p.gender?.replace(/_/g, " "), p.city].filter(Boolean).join(" · ") ||
          undefined
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-1">
          <PanelHeader title="Health information" description="As provided by the patient." />
          <div className="grid gap-4 text-sm">
            <div className="rounded-control border border-coral-600/20 bg-coral-50 p-3">
              <p className="flex items-center gap-1.5 font-semibold text-coral-600">
                <AlertTriangle className="size-4" aria-hidden="true" /> Allergies
              </p>
              <p className="mt-1 whitespace-pre-line">{p.allergies || "None recorded"}</p>
            </div>
            <div>
              <p className="font-semibold">Medical history</p>
              <p className="mt-1 whitespace-pre-line text-ink-700">{p.medical_history || "None recorded"}</p>
            </div>
            <div>
              <p className="font-semibold">Contact</p>
              <p className="mt-1 text-ink-700">{identity?.phone ?? "No phone"}</p>
              {p.emergency_contact_name ? (
                <p className="mt-1 text-ink-700">
                  Emergency: {p.emergency_contact_name}
                  {p.emergency_contact_phone ? `, ${p.emergency_contact_phone}` : ""}
                </p>
              ) : null}
            </div>
          </div>
        </Panel>

        <div className="grid content-start gap-5 lg:col-span-2">
          <Panel>
            <PanelHeader title="Appointments with you" />
            <ul className="divide-y divide-line text-sm">
              {chart.appointments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    {formatClinicDateTime(a.starts_at)}
                    <span className="text-ink-600"> · {a.appointment_type === "online" ? "Online" : "In clinic"}</span>
                    {a.reason_for_visit ? <span className="block text-ink-600">{a.reason_for_visit}</span> : null}
                  </span>
                  <span className="flex items-center gap-2">
                    <AppointmentStatus status={a.status} />
                    {["confirmed", "checked_in", "completed"].includes(a.status) ? (
                      <Link
                        href={`/doctor/consultations/${a.id}`}
                        className="font-semibold text-teal-700 hover:underline"
                      >
                        Notes
                      </Link>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Consultations" description="Including those recorded by other treating doctors." />
            {chart.consultations.length === 0 ? (
              <p className="text-sm text-ink-600">No consultations recorded yet.</p>
            ) : (
              <ul className="grid gap-3 text-sm">
                {chart.consultations.map((c) => (
                  <li key={c.id} className="rounded-control bg-apricot-50 p-3">
                    <p className="font-semibold">
                      {formatClinicDate(c.consultation_date)}: {c.diagnosis ?? "No diagnosis recorded"}
                    </p>
                    {c.treatment_plan ? <p className="mt-1 whitespace-pre-line">{c.treatment_plan}</p> : null}
                    {c.follow_up_date ? (
                      <p className="mt-1 text-ink-600">Follow-up: {formatClinicDate(c.follow_up_date)}</p>
                    ) : null}
                    {c.doctor_id !== doctorId ? (
                      <p className="mt-1 text-xs text-ink-600">Recorded by another doctor</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Prescriptions" />
            {chart.prescriptions.length === 0 ? (
              <p className="text-sm text-ink-600">No prescriptions yet.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {chart.prescriptions.map((rx) => (
                  <li key={rx.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span>
                      {rx.doctor_id === doctorId ? (
                        <Link
                          href={`/doctor/prescriptions/${rx.id}`}
                          className="font-semibold text-teal-700 hover:underline"
                        >
                          {rx.prescription_number}
                        </Link>
                      ) : (
                        <span className="font-semibold">{rx.prescription_number}</span>
                      )}
                      <span className="text-ink-600"> · {formatClinicDate(rx.finalized_at ?? rx.created_at)}</span>
                      {rx.diagnosis ? <span className="block text-ink-600">{rx.diagnosis}</span> : null}
                    </span>
                    <Badge tone={rx.status === "draft" ? "neutral" : rx.status === "void" ? "outline" : "teal"}>
                      {rx.status === "draft" ? "Draft" : rx.status === "void" ? "Voided" : "Finalised"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
