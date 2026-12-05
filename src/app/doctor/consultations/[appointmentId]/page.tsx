import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Pill } from "lucide-react";
import { ConsultationForm } from "@/components/doctor/consultation-form";
import { AppointmentStatus } from "@/components/patient/appointment-status";
import { ActionButton } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { FormAlert } from "@/components/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDateTime } from "@/lib/format";
import { getConsultationContext } from "@/services/doctors/portal";
import { startPrescription } from "../../actions";

export const metadata: Metadata = { title: "Consultation" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConsultationPage({ params }: PageProps<"/doctor/consultations/[appointmentId]">) {
  const doctorId = await requireDoctorId();
  const { appointmentId } = await params;
  if (!UUID.test(appointmentId)) notFound();
  const ctx = await getConsultationContext(doctorId, appointmentId);
  if (!ctx) notFound();
  const { appointment: a, consultation: c, chart } = ctx;
  const writable = ["confirmed", "checked_in", "completed"].includes(a.status);
  const prescriptions = (c?.prescriptions ?? []) as { id: string; prescription_number: string; status: string }[];

  return (
    <>
      <Link
        href="/doctor/consultations"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Consultations
      </Link>
      <PortalHeading
        title={ctx.patient?.name ?? "Patient"}
        lead={`${formatClinicDateTime(a.starts_at)} · ${a.appointment_type === "online" ? "Online" : "In clinic"}`}
        action={<AppointmentStatus status={a.status} />}
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader title="Consultation notes" />
          {a.reason_for_visit ? (
            <p className="mb-4 text-sm text-ink-600">Patient&apos;s reason: {a.reason_for_visit}</p>
          ) : null}
          {writable ? (
            <ConsultationForm
              defaults={{
                appointmentId: a.id,
                diagnosis: c?.diagnosis ?? "",
                clinicalNotes: c?.clinical_notes ?? "",
                treatmentPlan: c?.treatment_plan ?? "",
                followUpDate: c?.follow_up_date ?? "",
              }}
            />
          ) : (
            <FormAlert tone="info">Notes can be written once the appointment is confirmed.</FormAlert>
          )}
        </Panel>

        <div className="grid content-start gap-5">
          <Panel>
            <PanelHeader title="Allergies and history" />
            <p className="flex items-center gap-1.5 text-sm font-semibold text-coral-600">
              <AlertTriangle className="size-4" aria-hidden="true" /> Allergies
            </p>
            <p className="mt-1 text-sm whitespace-pre-line">{chart?.allergies || "None recorded"}</p>
            <p className="mt-3 text-sm font-semibold">Medical history</p>
            <p className="mt-1 text-sm whitespace-pre-line text-ink-700">{chart?.medical_history || "None recorded"}</p>
            <Link
              href={`/doctor/patients/${a.patient_id}`}
              className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline"
            >
              Full patient record
            </Link>
          </Panel>
          <Panel>
            <PanelHeader title="Prescription" />
            {prescriptions.length ? (
              <ul className="mb-3 grid gap-2 text-sm">
                {prescriptions.map((rx) => (
                  <li key={rx.id} className="flex items-center justify-between gap-2">
                    <Link
                      href={`/doctor/prescriptions/${rx.id}`}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      {rx.prescription_number}
                    </Link>
                    <Badge tone={rx.status === "draft" ? "neutral" : rx.status === "void" ? "outline" : "teal"}>
                      {rx.status === "draft" ? "Draft" : rx.status === "void" ? "Voided" : "Finalised"}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : null}
            {c ? (
              prescriptions.some((rx) => rx.status === "draft") ? null : (
                <ActionButton
                  action={startPrescription}
                  payload={{ id: c.id }}
                  variant="secondary"
                  pendingLabel="Starting…"
                >
                  <Pill aria-hidden="true" /> Write prescription
                </ActionButton>
              )
            ) : (
              <p className="text-sm text-ink-600">Save the consultation first, then write a prescription.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
