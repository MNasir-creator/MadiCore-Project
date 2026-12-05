import type { Metadata } from "next";
import { FileText, Stethoscope } from "lucide-react";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { formatClinicDate } from "@/lib/format";
import { getMyRecords } from "@/services/patients/queries";

export const metadata: Metadata = { title: "Medical records" };

export default async function PatientRecordsPage() {
  const { consultations, records, doctors } = await getMyRecords();
  return (
    <>
      <PortalHeading
        title="Medical records"
        lead="Written by your doctors after each visit. Only you and the doctors treating you can see them."
      />
      <div className="grid gap-6">
        <Panel>
          <PanelHeader title="Consultations" />
          {consultations.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="No consultation notes yet"
              description="After a visit, your doctor's summary appears here."
            />
          ) : (
            <ul className="grid gap-4">
              {consultations.map((c) => (
                <li key={c.id} className="border-b border-line pb-4 last:border-0">
                  <p className="font-semibold">
                    {formatClinicDate(c.consultation_date)} with {doctors.get(c.doctor_id)?.name ?? "your doctor"}
                  </p>
                  {c.diagnosis ? (
                    <p className="mt-1">
                      <span className="text-ink-600">Diagnosis: </span>
                      {c.diagnosis}
                    </p>
                  ) : null}
                  {c.treatment_plan ? (
                    <p className="mt-1">
                      <span className="text-ink-600">Plan: </span>
                      {c.treatment_plan}
                    </p>
                  ) : null}
                  {c.follow_up_date ? (
                    <p className="mt-1 text-sm text-ink-600">Follow-up {formatClinicDate(c.follow_up_date)}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Reports and documents" />
          {records.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents yet"
              description="Lab reports and documents your doctor shares will appear here."
            />
          ) : (
            <ul className="grid gap-3">
              {records.map((r) => (
                <li key={r.id} className="border-b border-line pb-3 last:border-0">
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-sm text-ink-600">
                    {formatClinicDate(r.created_at)}
                    {r.doctor_id ? `, ${doctors.get(r.doctor_id)?.name ?? "your doctor"}` : ""}
                  </p>
                  {r.summary ? <p className="mt-1 text-sm">{r.summary}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
