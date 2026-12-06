import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Download } from "lucide-react";
import { PrescriptionHeaderForm, PrescriptionItemForm } from "@/components/doctor/prescription-forms";
import { ActionButton, ReasonAction } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDateTime } from "@/lib/format";
import { getMedicineCatalogue, getPrescriptionForEdit } from "@/services/doctors/portal";
import { deleteDraftPrescription, finalizePrescription, removePrescriptionItem, voidPrescription } from "../../actions";

export const metadata: Metadata = { title: "Prescription" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PrescriptionEditorPage({ params }: PageProps<"/doctor/prescriptions/[id]">) {
  const doctorId = await requireDoctorId();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [rx, catalogue] = await Promise.all([getPrescriptionForEdit(doctorId, id), getMedicineCatalogue()]);
  if (!rx) notFound();
  const draft = rx.status === "draft";

  return (
    <>
      <Link
        href="/doctor/prescriptions"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Prescriptions
      </Link>
      <PortalHeading
        title={rx.prescription_number}
        lead={`For ${rx.patient?.name ?? "patient"}${rx.finalized_at ? ` · finalised ${formatClinicDateTime(rx.finalized_at)}` : ""}`}
        action={
          <Badge tone={draft ? "neutral" : rx.status === "void" ? "outline" : "teal"}>
            {draft ? "Draft, not visible to the patient" : rx.status === "void" ? "Voided" : "Finalised"}
          </Badge>
        }
      />

      <div className="mb-5 flex gap-2 rounded-control border border-coral-600/20 bg-coral-50 px-4 py-3 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-coral-600" aria-hidden="true" />
        <p>
          <span className="font-semibold text-coral-600">Allergies: </span>
          {rx.allergies || "None recorded by the patient"}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="grid content-start gap-5 lg:col-span-2">
          <Panel>
            <PanelHeader title="Medicines" />
            {rx.prescription_items.length === 0 ? (
              <p className="text-sm text-ink-600">No medicines added yet.</p>
            ) : (
              <ol className="grid gap-2">
                {rx.prescription_items.map((i, n) => (
                  <li
                    key={i.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-control bg-apricot-50 px-3 py-2.5 text-sm"
                  >
                    <span>
                      <span className="font-semibold">
                        {n + 1}. {i.medicine_name}
                      </span>
                      <span className="block">
                        {i.dosage}, {i.frequency}, {i.route}, for {i.duration}
                      </span>
                      {i.instructions ? <span className="block text-ink-600">{i.instructions}</span> : null}
                    </span>
                    {draft ? (
                      <ActionButton
                        action={removePrescriptionItem}
                        payload={{ id: i.id }}
                        variant="ghost"
                        pendingLabel="Removing…"
                      >
                        Remove
                      </ActionButton>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
            {draft ? (
              <div className="mt-5 border-t border-line pt-5">
                <h3 className="mb-3 font-semibold">Add a medicine</h3>
                <PrescriptionItemForm prescriptionId={rx.id} catalogue={catalogue} />
              </div>
            ) : null}
          </Panel>
        </div>

        <div className="grid content-start gap-5">
          <Panel>
            <PanelHeader title="Details" />
            {draft ? (
              <PrescriptionHeaderForm
                defaults={{ prescriptionId: rx.id, diagnosis: rx.diagnosis ?? "", instructions: rx.instructions ?? "" }}
              />
            ) : (
              <div className="grid gap-2 text-sm">
                <p>
                  <span className="font-semibold">Diagnosis: </span>
                  {rx.diagnosis ?? "—"}
                </p>
                {rx.instructions ? <p className="whitespace-pre-line">{rx.instructions}</p> : null}
              </div>
            )}
          </Panel>

          <Panel tone="apricot">
            {draft ? (
              <>
                <PanelHeader
                  title="Finalise"
                  description="Check every medicine against the allergies. After finalising, nothing can be changed and the patient is notified."
                />
                <div className="grid gap-3">
                  <ActionButton
                    action={finalizePrescription}
                    payload={{ id: rx.id }}
                    variant="primary"
                    confirm="Finalise this prescription? It can't be edited afterwards."
                    pendingLabel="Finalising…"
                  >
                    Finalise and share
                  </ActionButton>
                  <ActionButton
                    action={deleteDraftPrescription}
                    payload={{ id: rx.id }}
                    variant="ghost"
                    className="text-coral-600 hover:bg-coral-50"
                    confirm="Delete this draft?"
                  >
                    Delete draft
                  </ActionButton>
                </div>
              </>
            ) : (
              <>
                <PanelHeader
                  title="Document"
                  description="A PDF is generated from the finalised record each time it is opened."
                />
                <Button asChild variant="outline">
                  <a href={`/api/prescriptions/${rx.id}/pdf`} target="_blank" rel="noopener">
                    <Download aria-hidden="true" /> Download PDF
                  </a>
                </Button>
                {rx.status === "finalized" ? (
                  <div className="mt-4 border-t border-apricot-200 pt-4">
                    <ReasonAction
                      action={voidPrescription}
                      payload={{ id: rx.id }}
                      trigger="Withdraw this prescription"
                      label="Why is it being withdrawn? (kept in the audit log)"
                      submitLabel="Withdraw prescription"
                    />
                    <p className="mt-2 text-xs text-ink-600">
                      To correct it, withdraw it and write a new one from the consultation.
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
