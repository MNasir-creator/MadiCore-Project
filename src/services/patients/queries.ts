import "server-only";
import { createClient } from "@/lib/supabase/server";

/** All queries run as the signed-in patient; RLS limits every result to their own data. */

export async function getDoctorNames(doctorIds: string[]) {
  if (doctorIds.length === 0) return new Map<string, { name: string; slug: string; title: string; isDemo: boolean }>();
  const supabase = await createClient();
  const { data } = await supabase
    .from("doctor_directory_profiles")
    .select("doctor_id, display_name, slug, professional_title, is_demo")
    .in("doctor_id", [...new Set(doctorIds)]);
  return new Map(
    (data ?? []).map((d) => [
      d.doctor_id,
      { name: d.display_name, slug: d.slug, title: d.professional_title, isDemo: d.is_demo },
    ]),
  );
}

/** Hours before the start when patients can still change a booking online (mirrors the DB setting). */
export const CHANGE_WINDOW_HOURS = 24;

export async function getMyAppointments() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(
      "id, doctor_id, appointment_type, starts_at, ends_at, status, reason_for_visit, cancellation_reason, meeting_url, is_demo, clinic_locations(name, city, area, is_demo)",
    )
    .order("starts_at", { ascending: true });
  if (error) throw new Error(error.message);
  const doctors = await getDoctorNames((data ?? []).map((a) => a.doctor_id));
  const now = Date.now();
  const rows = (data ?? []).map((a) => ({
    ...a,
    doctor: doctors.get(a.doctor_id) ?? null,
    insideChangeWindow: Date.parse(a.starts_at) - now < CHANGE_WINDOW_HOURS * 3_600_000,
  }));
  return {
    upcoming: rows.filter(
      (a) => ["pending", "confirmed", "checked_in"].includes(a.status) && Date.parse(a.ends_at) > now,
    ),
    past: rows
      .filter((a) => !(["pending", "confirmed", "checked_in"].includes(a.status) && Date.parse(a.ends_at) > now))
      .reverse(),
  };
}

export type MyAppointment = Awaited<ReturnType<typeof getMyAppointments>>["upcoming"][number];

export async function getMyAppointment(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("id, doctor_id, appointment_type, starts_at, ends_at, status, is_demo")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const doctors = await getDoctorNames([data.doctor_id]);
  return { ...data, doctor: doctors.get(data.doctor_id) ?? null };
}

export async function getMyNotifications(limit = 50) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, title, message, notification_type, link_path, is_read, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getMyInvoices() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "id, invoice_number, appointment_id, subtotal, tax, discount, total, amount_paid, currency, payment_status, issued_at, due_date, is_demo, invoice_items(id, description, quantity, unit_price, total), payments(id, amount, method, payment_status, paid_at)",
    )
    .order("issued_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getMyRecords() {
  const supabase = await createClient();
  const [consultations, records] = await Promise.all([
    supabase
      .from("consultations")
      .select("id, doctor_id, consultation_date, diagnosis, treatment_plan, follow_up_date")
      .order("consultation_date", { ascending: false }),
    supabase
      .from("medical_records")
      .select("id, doctor_id, record_type, title, summary, document_path, created_at")
      .order("created_at", { ascending: false }),
  ]);
  const doctors = await getDoctorNames([
    ...(consultations.data ?? []).map((c) => c.doctor_id),
    ...(records.data ?? []).flatMap((r) => (r.doctor_id ? [r.doctor_id] : [])),
  ]);
  return { consultations: consultations.data ?? [], records: records.data ?? [], doctors };
}

export async function getMyPrescriptions() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prescriptions")
    .select(
      "id, doctor_id, prescription_number, status, diagnosis, instructions, finalized_at, created_at, prescription_items(id, medicine_name, dosage, frequency, route, duration, instructions)",
    )
    .order("created_at", { ascending: false });
  const doctors = await getDoctorNames((data ?? []).map((p) => p.doctor_id));
  return (data ?? []).map((p) => ({ ...p, doctor: doctors.get(p.doctor_id) ?? null }));
}

export async function getMyProfile(userId: string) {
  const supabase = await createClient();
  const [profile, patient, prefs] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, email_display").eq("id", userId).maybeSingle(),
    supabase
      .from("patient_profiles")
      .select(
        "date_of_birth, gender, address, city, emergency_contact_name, emergency_contact_phone, allergies, medical_history",
      )
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("notification_preferences")
      .select("email_enabled, sms_enabled, in_app_enabled")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  return { profile: profile.data, patient: patient.data, prefs: prefs.data };
}
