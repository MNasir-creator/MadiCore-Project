import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, ShieldCheck, Stethoscope } from "lucide-react";
import { ActionButton, ReasonAction } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { getAuthContext } from "@/lib/auth/session";
import { formatClinicDate, formatPKR } from "@/lib/format";
import { getApplications, getDemoDoctorCount, getRealDoctors, type AdminApplication } from "@/services/admin/doctors";
import { approveApplication, rejectApplication, setPublication } from "./actions";

export const metadata: Metadata = { title: "Doctors" };

const APP_STATUS = {
  pending_verification: { label: "Waiting for review", tone: "neutral" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "outline" },
} as const;

export default async function AdminDoctorsPage() {
  const ctx = await getAuthContext();
  // Receptionists and pharmacists share the admin portal but not doctor verification.
  if (!ctx?.roles.includes("admin")) redirect("/admin/dashboard");

  const [applications, doctors, demoCount] = await Promise.all([
    getApplications(),
    getRealDoctors(),
    getDemoDoctorCount(),
  ]);
  const pending = applications.filter((a) => a.application_status === "pending_verification");
  const reviewed = applications.filter((a) => a.application_status !== "pending_verification");

  return (
    <>
      <PortalHeading
        title="Doctors"
        lead="Review applications against the licence and credential documents, then publish approved doctors once their hours are set."
      />

      <section aria-labelledby="pending-heading">
        <h2 id="pending-heading" className="mb-3 text-lg font-bold">
          Applications waiting for review <span className="text-ink-600">({pending.length})</span>
        </h2>
        {pending.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No applications waiting"
            description="New doctor applications appear here as soon as they are submitted."
          />
        ) : (
          <ul className="grid gap-4">
            {pending.map((a) => (
              <ApplicationCard key={a.id} application={a} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="doctors-heading" className="mt-10">
        <h2 id="doctors-heading" className="mb-3 text-lg font-bold">
          Approved doctors
        </h2>
        {doctors.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="No approved doctors yet"
            description={`Approve an application to add a real doctor. The directory currently lists ${demoCount} synthetic demonstration profiles.`}
          />
        ) : (
          <div className="overflow-x-auto rounded-panel border border-line bg-paper shadow-panel">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line bg-apricot-50 text-ink-600">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Doctor
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Approved
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Fee
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Listing
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {doctors.map((d) => (
                  <tr key={d.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{d.full_name}</p>
                      <p className="text-ink-600">{d.professional_title}</p>
                    </td>
                    <td className="px-4 py-3">{d.approved_at ? formatClinicDate(d.approved_at) : "—"}</td>
                    <td className="px-4 py-3 tabular-nums">{formatPKR(d.consultation_fee)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={d.publication === "published" ? "success" : "outline"}>
                        {d.publication === "published"
                          ? "Listed"
                          : d.publication === "draft"
                            ? "Not yet listed"
                            : "Hidden"}
                      </Badge>
                      {!d.hasHours ? <p className="mt-1 text-xs text-ink-600">No opening hours set yet</p> : null}
                      {d.publication === "published" && d.slug ? (
                        <Link
                          href={`/doctors/${d.slug}`}
                          className="mt-1 block text-xs font-semibold text-teal-700 hover:underline"
                        >
                          View public profile
                        </Link>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {d.publication === "published" ? (
                        <ActionButton
                          action={setPublication}
                          payload={{ doctorId: d.id, status: "unpublished" }}
                          confirm="Hide this doctor from Find a doctor? Existing appointments stay."
                        >
                          Hide listing
                        </ActionButton>
                      ) : (
                        <ActionButton
                          action={setPublication}
                          payload={{ doctorId: d.id, status: "published" }}
                          variant="primary"
                        >
                          Publish
                        </ActionButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {reviewed.length > 0 ? (
        <section aria-label="Review history" className="mt-10">
          <Panel>
            <PanelHeader title="Review history" description="Applications that have already been decided." />
            <ul className="divide-y divide-line text-sm">
              {reviewed.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-semibold">{a.applicant?.full_name ?? "Applicant"}</span>
                    <span className="text-ink-600">, {a.professional_title}</span>
                    {a.rejection_reason ? (
                      <span className="block text-ink-600">Reason: {a.rejection_reason}</span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-ink-600">
                      {a.admin_reviewed_at ? formatClinicDate(a.admin_reviewed_at) : ""}
                    </span>
                    <Badge tone={APP_STATUS[a.application_status].tone}>{APP_STATUS[a.application_status].label}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      ) : null}
    </>
  );
}

function ApplicationCard({ application: a }: { application: AdminApplication }) {
  return (
    <li className="rounded-panel border border-line bg-paper p-5 shadow-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-bold">{a.applicant?.full_name ?? "Applicant"}</p>
          <p className="text-ink-600">
            {a.professional_title}
            {a.specialty ? `, ${a.specialty}` : ""}
          </p>
        </div>
        <Badge tone="neutral">Submitted {formatClinicDate(a.created_at)}</Badge>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Detail label="Licence number" value={a.license_number} />
        <Detail label="Experience" value={a.experience_years != null ? `${a.experience_years} years` : "Not given"} />
        <Detail label="Qualifications" value={a.qualificationList.join(", ") || "Not given"} />
        <Detail
          label="Trained at"
          value={[a.institution, a.training_country].filter(Boolean).join(", ") || "Not given"}
        />
        <Detail label="Email" value={a.applicant?.email_display ?? "Not shown"} />
        <Detail label="Phone" value={a.applicant?.phone ?? "Not given"} />
      </dl>

      <div className="mt-4 flex items-center gap-2 rounded-control bg-apricot-50 px-3 py-2.5 text-sm">
        <FileText className="size-4 shrink-0 text-apricot-700" aria-hidden="true" />
        {a.credential_document_path ? (
          <a
            href={`/admin/doctors/credential/${a.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-teal-700 underline"
          >
            Open credential document (link valid for 60 seconds)
          </a>
        ) : (
          <span className="text-ink-600">
            No credential document uploaded yet. Ask the applicant to upload one before approving.
          </span>
        )}
      </div>

      <p className="mt-3 text-sm text-ink-600">
        Check the licence with the Pakistan Medical and Dental Council (or the issuing regulator) before approving.
      </p>
      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-3">
        <ActionButton
          action={approveApplication}
          payload={{ id: a.id }}
          variant="primary"
          confirm={`Approve ${a.applicant?.full_name ?? "this applicant"} as a doctor? They will be able to see their patients' records.`}
          pendingLabel="Approving…"
        >
          Approve
        </ActionButton>
        <ReasonAction
          action={rejectApplication}
          payload={{ applicationId: a.id }}
          trigger="Reject"
          label="Reason for the applicant (they will see this)"
          submitLabel="Reject application"
          minLength={10}
        />
      </div>
    </li>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink-600">{label}</dt>
      <dd className="font-semibold break-words">{value}</dd>
    </div>
  );
}
