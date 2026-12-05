import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { DoctorProfileForm } from "@/components/doctor/doctor-profile-form";
import { PortalHeading } from "@/components/portal/portal-page";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireDoctorId } from "@/lib/auth/doctor";
import { formatClinicDate } from "@/lib/format";
import { getMyDoctorProfile } from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Profile" };

export default async function DoctorProfilePage() {
  const doctorId = await requireDoctorId();
  const { profile: p, directory, specialties, qualifications } = await getMyDoctorProfile(doctorId);
  if (!p) return null;
  const listed = directory?.publication_status === "published";

  return (
    <>
      <PortalHeading
        title="Profile"
        lead="What patients see in Find a doctor. Verified details can only be changed by the clinic administrator."
        action={
          <Badge tone={listed ? "success" : "outline"}>{listed ? "Listed in Find a doctor" : "Not listed yet"}</Badge>
        }
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader title="Public details" />
          <DoctorProfileForm
            defaults={{
              biography: p.biography ?? "",
              subSpecialization: p.sub_specialization ?? "",
              languages: p.languages.join(", "),
              consultationFee: p.consultation_fee,
              consultationTypes: p.consultation_types,
            }}
          />
        </Panel>
        <Panel tone="apricot">
          <PanelHeader title="Verified details" />
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="text-ink-600">Name</dt>
              <dd className="font-semibold">{p.full_name}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Title</dt>
              <dd className="font-semibold">{p.professional_title}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Specialty</dt>
              <dd className="font-semibold">{specialties.map((s) => s.name).join(", ") || "—"}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Experience</dt>
              <dd className="font-semibold">{p.experience_years} years</dd>
            </div>
            <div>
              <dt className="text-ink-600">Qualifications</dt>
              <dd className="font-semibold">{qualifications.map((q) => q.qualification).join(", ") || "—"}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Verification</dt>
              <dd className="flex items-center gap-1.5 font-semibold text-pulse-700">
                <BadgeCheck className="size-4" aria-hidden="true" />
                Verified{p.approved_at ? ` ${formatClinicDate(p.approved_at)}` : ""}
              </dd>
            </div>
          </dl>
          {listed && directory?.slug ? (
            <Link
              href={`/doctors/${directory.slug}`}
              className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline"
            >
              View your public profile
            </Link>
          ) : (
            <p className="mt-4 text-sm text-ink-600">
              Add your weekly hours, then ask the clinic administrator to publish your profile.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
