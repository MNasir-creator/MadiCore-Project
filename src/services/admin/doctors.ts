import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Admin-only reads. RLS lets admins (and only admins) see applications and credentials. */

export async function getApplications() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("doctor_applications")
    .select(
      "id, user_id, application_status, professional_title, license_number, experience_years, institution, training_country, practice_country, qualifications, credential_document_path, rejection_reason, created_at, admin_reviewed_at, specializations(name)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  const userIds = [...new Set((data ?? []).map((a) => a.user_id))];
  const { data: people } = userIds.length
    ? await supabase.from("profiles").select("id, full_name, email_display, phone").in("id", userIds)
    : { data: [] };
  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  return (data ?? []).map((a) => ({
    ...a,
    specialty: (a.specializations as { name: string } | null)?.name ?? null,
    qualificationList: Array.isArray(a.qualifications) ? a.qualifications.filter((q) => typeof q === "string") : [],
    applicant: byId.get(a.user_id) ?? null,
  }));
}
export type AdminApplication = Awaited<ReturnType<typeof getApplications>>[number];

/** Real (non-demo) doctors with their directory status. Demo doctors are managed by the seed. */
export async function getRealDoctors() {
  const supabase = await createClient();
  const [{ data: doctors }, { data: directory }, { data: availability }] = await Promise.all([
    supabase
      .from("doctor_profiles")
      .select("id, full_name, professional_title, verification_status, approved_at, consultation_fee")
      .eq("is_demo", false)
      .order("approved_at", { ascending: false }),
    supabase.from("doctor_directory_profiles").select("doctor_id, slug, publication_status").eq("is_demo", false),
    supabase.from("doctor_availability").select("doctor_id").eq("is_active", true),
  ]);
  const dir = new Map((directory ?? []).map((d) => [d.doctor_id, d]));
  const withHours = new Set((availability ?? []).map((a) => a.doctor_id));
  return (doctors ?? []).map((d) => ({
    ...d,
    slug: dir.get(d.id)?.slug ?? null,
    publication: dir.get(d.id)?.publication_status ?? "draft",
    hasHours: withHours.has(d.id),
  }));
}

export async function getDemoDoctorCount() {
  const supabase = await createClient();
  const { count } = await supabase
    .from("doctor_directory_profiles")
    .select("id", { count: "exact", head: true })
    .eq("is_demo", true)
    .eq("publication_status", "published");
  return count ?? 0;
}
