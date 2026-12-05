import type { Metadata } from "next";
import { Download, Pill } from "lucide-react";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { formatClinicDate } from "@/lib/format";
import { getMyPrescriptions } from "@/services/patients/queries";

export const metadata: Metadata = { title: "Prescriptions" };

export default async function PatientPrescriptionsPage() {
  const prescriptions = await getMyPrescriptions();
  return (
    <>
      <PortalHeading
        title="Prescriptions"
        lead="Prescriptions your doctors have finalised. They can't be changed after signing."
      />
      {prescriptions.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No prescriptions yet"
          description="When a doctor finalises a prescription for you, it appears here."
        />
      ) : (
        <ul className="grid gap-4">
          {prescriptions.map((p) => (
            <li key={p.id} className="rounded-panel border border-line bg-paper p-5 shadow-panel">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold">{p.prescription_number}</p>
                  <p className="text-sm text-ink-600">
                    {p.doctor?.name ?? "Your doctor"}, {formatClinicDate(p.finalized_at ?? p.created_at)}
                  </p>
                </div>
                <Badge tone={p.status === "void" ? "outline" : "teal"}>
                  {p.status === "void" ? "Voided" : "Finalised"}
                </Badge>
              </div>
              <ul className="mt-3 grid gap-2">
                {p.prescription_items.map((i) => (
                  <li key={i.id} className="rounded-control bg-apricot-50 px-3 py-2 text-sm">
                    <span className="font-semibold">{i.medicine_name}</span>, {i.dosage}, {i.frequency}, {i.route}, for{" "}
                    {i.duration}
                    {i.instructions ? <span className="block text-ink-600">{i.instructions}</span> : null}
                  </li>
                ))}
              </ul>
              {p.instructions ? <p className="mt-3 text-sm">{p.instructions}</p> : null}
              <a
                href={`/api/prescriptions/${p.id}/pdf`}
                target="_blank"
                rel="noopener"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"
              >
                <Download className="size-4" aria-hidden="true" /> Download PDF
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
