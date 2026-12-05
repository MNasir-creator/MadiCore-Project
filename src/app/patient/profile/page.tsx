import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalHeading } from "@/components/portal/portal-page";
import { Panel } from "@/components/ui/panel";
import { getAuthContext } from "@/lib/auth/session";
import { getMyProfile } from "@/services/patients/queries";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

const toPhone = (v: string | null | undefined) => (v ? v.replace(/^\+92/, "0") : "");

export default async function PatientProfilePage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/patient/profile");
  const { profile, patient, prefs } = await getMyProfile(ctx.userId);

  return (
    <>
      <PortalHeading title="Profile" lead="Keep your details current so the clinic can reach you." />
      <Panel className="max-w-3xl">
        <ProfileForm
          email={profile?.email_display ?? ""}
          defaults={{
            fullName: profile?.full_name ?? "",
            phone: toPhone(profile?.phone),
            dateOfBirth: patient?.date_of_birth ?? "",
            gender: patient?.gender ?? "",
            address: patient?.address ?? "",
            city: patient?.city ?? "",
            emergencyContactName: patient?.emergency_contact_name ?? "",
            emergencyContactPhone: toPhone(patient?.emergency_contact_phone),
            allergies: patient?.allergies ?? "",
            medicalHistory: patient?.medical_history ?? "",
            emailEnabled: prefs?.email_enabled ?? true,
            smsEnabled: prefs?.sms_enabled ?? false,
          }}
        />
      </Panel>
    </>
  );
}
