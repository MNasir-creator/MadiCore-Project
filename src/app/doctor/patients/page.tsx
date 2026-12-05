import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDate, formatClinicDateTime } from "@/lib/format";
import { getMyPatients } from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Patients" };

export default async function DoctorPatientsPage() {
  const doctorId = await requireDoctorId();
  const patients = await getMyPatients(doctorId);
  return (
    <>
      <PortalHeading
        title="Patients"
        lead="Patients who have booked with you. You can see a patient's record only while you have a care relationship with them."
      />
      {patients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No patients yet"
          description="Patients appear here once they book an appointment with you."
        />
      ) : (
        <div className="overflow-x-auto rounded-panel border border-line bg-paper shadow-panel">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-line bg-apricot-50 text-ink-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Patient
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Last visit
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Next visit
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Visits
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patients.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <Link href={`/doctor/patients/${p.id}`} className="font-semibold text-teal-700 hover:underline">
                      {p.patient?.name ?? "Patient"}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{p.last ? formatClinicDate(p.last) : "—"}</td>
                  <td className="px-4 py-3">{p.next ? formatClinicDateTime(p.next) : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{p.visits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
