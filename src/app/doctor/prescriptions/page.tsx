import type { Metadata } from "next";
import Link from "next/link";
import { Pill } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDate } from "@/lib/format";
import { getDoctorPrescriptions } from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Prescriptions" };

export default async function DoctorPrescriptionsPage({ searchParams }: PageProps<"/doctor/prescriptions">) {
  const doctorId = await requireDoctorId();
  const [list, sp] = await Promise.all([getDoctorPrescriptions(doctorId), searchParams]);
  return (
    <>
      <PortalHeading
        title="Prescriptions"
        lead="Start a prescription from a consultation. Drafts stay private until you finalise them; finalised prescriptions can't be edited."
      />
      {sp.deleted ? (
        <FormAlert tone="success" className="mb-5">
          Draft deleted.
        </FormAlert>
      ) : null}
      {list.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No prescriptions yet"
          description="Open a consultation and choose “Write prescription”."
        />
      ) : (
        <ul className="divide-y divide-line rounded-panel border border-line bg-paper px-5 shadow-panel">
          {list.map((rx) => (
            <li key={rx.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span>
                <Link href={`/doctor/prescriptions/${rx.id}`} className="font-semibold text-teal-700 hover:underline">
                  {rx.prescription_number}
                </Link>
                <span className="text-ink-600">
                  {" "}
                  · {rx.patient?.name ?? "Patient"} · {formatClinicDate(rx.finalized_at ?? rx.created_at)}
                </span>
                <span className="block text-ink-600">
                  {rx.itemCount} medicine{rx.itemCount === 1 ? "" : "s"}
                  {rx.diagnosis ? ` · ${rx.diagnosis}` : ""}
                </span>
              </span>
              <Badge tone={rx.status === "draft" ? "neutral" : rx.status === "void" ? "outline" : "teal"}>
                {rx.status === "draft" ? "Draft" : rx.status === "void" ? "Voided" : "Finalised"}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
