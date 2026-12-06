import "server-only";
import { createClient } from "@/lib/supabase/server";
import { clinicToday } from "@/lib/format";

/**
 * Doctor-portal queries. Each one runs as the signed-in doctor, so RLS limits results to
 * their own schedule and to patients they have a care relationship with.
 */

const ACTIVE = ["pending", "confirmed", "checked_in"] as const;
export type AppointmentStatus = "pending" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show";

/** Karachi is UTC+5 all year (no daylight saving), so local midnight is a fixed offset. */
export function karachiMidnight(isoDate: string) {
  return new Date(`${isoDate}T00:00:00+05:00`);
}
export function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** user_id → name/phone/email for patients the doctor may see. */
async function patientIdentities(patientIds: string[]) {
  const out = new Map<string, { userId: string; name: string; phone: string | null; email: string | null }>();
  if (patientIds.length === 0) return out;
  const supabase = await createClient();
  const { data: patients } = await supabase
    .from("patient_profiles")
    .select("id, user_id")
    .in("id", [...new Set(patientIds)]);
  const userIds = (patients ?? []).map((p) => p.user_id);
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, full_name, phone, email_display").in("id", userIds)
    : { data: [] };
  const byUser = new Map((profiles ?? []).map((p) => [p.id, p]));
  for (const p of patients ?? []) {
    const prof = byUser.get(p.user_id);
    out.set(p.id, {
      userId: p.user_id,
      name: prof?.full_name || "Patient",
      phone: prof?.phone ?? null,
      email: prof?.email_display ?? null,
    });
  }
  return out;
}

const APPT_COLUMNS =
  "id, patient_id, appointment_type, starts_at, ends_at, status, reason_for_visit, cancellation_reason, is_demo, clinic_locations(name, area, city, is_demo), consultations(id)";

export async function getDoctorAppointments(doctorId: string, from: Date, to: Date, statuses?: AppointmentStatus[]) {
  const supabase = await createClient();
  let q = supabase
    .from("appointments")
    .select(APPT_COLUMNS)
    .eq("doctor_id", doctorId)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at", { ascending: true })
    .limit(500);
  if (statuses?.length) q = q.in("status", statuses);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const people = await patientIdentities((data ?? []).map((a) => a.patient_id));
  const now = Date.now();
  return (data ?? []).map((a) => ({
    ...a,
    patient: people.get(a.patient_id) ?? null,
    hasConsultation: Array.isArray(a.consultations) ? a.consultations.length > 0 : Boolean(a.consultations),
    /** visits can be checked in, completed or marked missed from 30 minutes before the start */
    canProgress: Date.parse(a.starts_at) - now <= 30 * 60_000,
    isPast: Date.parse(a.ends_at) < now,
  }));
}
export type DoctorAppointment = Awaited<ReturnType<typeof getDoctorAppointments>>[number];

export async function getDoctorDashboard(doctorId: string) {
  const supabase = await createClient();
  const today = clinicToday();
  const start = karachiMidnight(today);
  const end = karachiMidnight(addDays(today, 1));
  const monthStart = karachiMidnight(`${today.slice(0, 8)}01`);

  const [todayList, pending, monthCount, patients, drafts] = await Promise.all([
    getDoctorAppointments(doctorId, start, end),
    supabase
      .from("appointments")
      .select("id, patient_id, appointment_type, starts_at, reason_for_visit", { count: "exact" })
      .eq("doctor_id", doctorId)
      .eq("status", "pending")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(5),
    supabase
      .from("consultations")
      .select("id", { count: "exact", head: true })
      .eq("doctor_id", doctorId)
      .gte("consultation_date", monthStart.toISOString()),
    supabase
      .from("appointments")
      .select("patient_id")
      .eq("doctor_id", doctorId)
      .in("status", [...ACTIVE, "completed"]),
    supabase
      .from("prescriptions")
      .select("id", { count: "exact", head: true })
      .eq("doctor_id", doctorId)
      .eq("status", "draft"),
  ]);
  const pendingPeople = await patientIdentities((pending.data ?? []).map((p) => p.patient_id));
  return {
    today: todayList.filter((a) => a.status !== "cancelled"),
    pending: (pending.data ?? []).map((p) => ({ ...p, patient: pendingPeople.get(p.patient_id) ?? null })),
    pendingCount: pending.count ?? 0,
    consultationsThisMonth: monthCount.count ?? 0,
    patientCount: new Set((patients.data ?? []).map((p) => p.patient_id)).size,
    draftPrescriptions: drafts.count ?? 0,
  };
}

export async function getMyPatients(doctorId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("patient_id, starts_at, status")
    .eq("doctor_id", doctorId)
    .in("status", [...ACTIVE, "completed"])
    .order("starts_at", { ascending: false });
  // rows arrive newest first: the first past visit seen is the latest; the last future one is the next
  const byPatient = new Map<string, { last: string | null; next: string | null; visits: number }>();
  const now = Date.now();
  for (const a of data ?? []) {
    const e = byPatient.get(a.patient_id) ?? { last: null, next: null, visits: 0 };
    e.visits += 1;
    const future = Date.parse(a.starts_at) > now;
    if (future && ACTIVE.includes(a.status as (typeof ACTIVE)[number])) e.next = a.starts_at;
    if (!future && !e.last) e.last = a.starts_at;
    byPatient.set(a.patient_id, e);
  }
  const people = await patientIdentities([...byPatient.keys()]);
  return [...byPatient.entries()]
    .map(([id, e]) => ({ id, ...e, patient: people.get(id) ?? null }))
    .sort((a, b) => (a.patient?.name ?? "").localeCompare(b.patient?.name ?? ""));
}

export async function getPatientChart(doctorId: string, patientId: string) {
  const supabase = await createClient();
  const { data: patient } = await supabase
    .from("patient_profiles")
    .select(
      "id, date_of_birth, gender, city, allergies, medical_history, emergency_contact_name, emergency_contact_phone",
    )
    .eq("id", patientId)
    .maybeSingle();
  if (!patient) return null; // RLS: no care relationship
  const [people, appointments, consultations, prescriptions, records] = await Promise.all([
    patientIdentities([patientId]),
    supabase
      .from("appointments")
      .select("id, starts_at, status, appointment_type, reason_for_visit")
      .eq("doctor_id", doctorId)
      .eq("patient_id", patientId)
      .order("starts_at", { ascending: false }),
    supabase
      .from("consultations")
      .select("id, appointment_id, doctor_id, consultation_date, diagnosis, treatment_plan, follow_up_date")
      .eq("patient_id", patientId)
      .order("consultation_date", { ascending: false }),
    supabase
      .from("prescriptions")
      .select("id, prescription_number, status, diagnosis, created_at, finalized_at, doctor_id")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false }),
    supabase
      .from("medical_records")
      .select("id, title, record_type, summary, created_at")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false }),
  ]);
  await supabase.rpc("record_access_event", {
    p_action: "patient_chart.view",
    p_entity_type: "patient_profile",
    p_entity_id: patientId,
  });
  return {
    patient,
    identity: people.get(patientId) ?? null,
    appointments: appointments.data ?? [],
    consultations: consultations.data ?? [],
    prescriptions: prescriptions.data ?? [],
    records: records.data ?? [],
  };
}

/** The appointment plus its consultation (if written), for the consultation editor. */
export async function getConsultationContext(doctorId: string, appointmentId: string) {
  const supabase = await createClient();
  const { data: appt } = await supabase
    .from("appointments")
    .select("id, patient_id, starts_at, status, appointment_type, reason_for_visit, is_demo")
    .eq("id", appointmentId)
    .eq("doctor_id", doctorId)
    .maybeSingle();
  if (!appt) return null;
  const [people, consult, patient] = await Promise.all([
    patientIdentities([appt.patient_id]),
    supabase
      .from("consultations")
      .select(
        "id, diagnosis, clinical_notes, treatment_plan, follow_up_date, consultation_date, prescriptions(id, prescription_number, status)",
      )
      .eq("appointment_id", appointmentId)
      .maybeSingle(),
    supabase
      .from("patient_profiles")
      .select("allergies, medical_history, date_of_birth, gender")
      .eq("id", appt.patient_id)
      .maybeSingle(),
  ]);
  return {
    appointment: appt,
    patient: people.get(appt.patient_id) ?? null,
    chart: patient.data,
    consultation: consult.data,
  };
}

export async function getConsultationQueue(doctorId: string) {
  const supabase = await createClient();
  const [needsNotes, recent] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, patient_id, starts_at, status, appointment_type, consultations(id)")
      .eq("doctor_id", doctorId)
      .in("status", ["confirmed", "checked_in", "completed"])
      .lte("starts_at", new Date(Date.now() + 30 * 60_000).toISOString())
      .order("starts_at", { ascending: false })
      .limit(100),
    supabase
      .from("consultations")
      .select("id, appointment_id, patient_id, consultation_date, diagnosis, follow_up_date")
      .eq("doctor_id", doctorId)
      .order("consultation_date", { ascending: false })
      .limit(50),
  ]);
  const waiting = (needsNotes.data ?? []).filter(
    (a) => !(Array.isArray(a.consultations) ? a.consultations.length : a.consultations),
  );
  const people = await patientIdentities([
    ...waiting.map((a) => a.patient_id),
    ...(recent.data ?? []).map((c) => c.patient_id),
  ]);
  return {
    waiting: waiting.map((a) => ({ ...a, patient: people.get(a.patient_id) ?? null })),
    recent: (recent.data ?? []).map((c) => ({ ...c, patient: people.get(c.patient_id) ?? null })),
  };
}

export async function getDoctorPrescriptions(doctorId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prescriptions")
    .select("id, patient_id, prescription_number, status, diagnosis, created_at, finalized_at, prescription_items(id)")
    .eq("doctor_id", doctorId)
    .order("created_at", { ascending: false })
    .limit(200);
  const people = await patientIdentities((data ?? []).map((p) => p.patient_id));
  return (data ?? []).map((p) => ({
    ...p,
    itemCount: p.prescription_items.length,
    patient: people.get(p.patient_id) ?? null,
  }));
}

export async function getPrescriptionForEdit(doctorId: string, id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prescriptions")
    .select(
      "id, patient_id, consultation_id, prescription_number, status, diagnosis, instructions, created_at, finalized_at, prescription_items(id, medicine_name, dosage, frequency, route, duration, instructions)",
    )
    .eq("id", id)
    .eq("doctor_id", doctorId)
    .maybeSingle();
  if (!data) return null;
  const [people, chart] = await Promise.all([
    patientIdentities([data.patient_id]),
    supabase.from("patient_profiles").select("allergies").eq("id", data.patient_id).maybeSingle(),
  ]);
  return { ...data, patient: people.get(data.patient_id) ?? null, allergies: chart.data?.allergies ?? null };
}

export async function getAvailabilityEditor(doctorId: string) {
  const supabase = await createClient();
  const [blocks, timeOff, clinics] = await Promise.all([
    supabase
      .from("doctor_availability")
      .select(
        "id, day_of_week, start_time, end_time, slot_duration_minutes, consultation_type, is_active, clinic_locations(name)",
      )
      .eq("doctor_id", doctorId)
      .order("day_of_week")
      .order("start_time"),
    supabase
      .from("doctor_time_off")
      .select("id, starts_at, ends_at, reason")
      .eq("doctor_id", doctorId)
      .gte("ends_at", new Date().toISOString())
      .order("starts_at"),
    supabase.from("clinic_locations").select("id, name, city, is_demo").eq("is_active", true).order("name"),
  ]);
  return { blocks: blocks.data ?? [], timeOff: timeOff.data ?? [], clinics: clinics.data ?? [] };
}

export async function getMyDoctorProfile(doctorId: string) {
  const supabase = await createClient();
  const [profile, directory, specs, quals] = await Promise.all([
    supabase
      .from("doctor_profiles")
      .select(
        "id, full_name, professional_title, experience_years, biography, languages, consultation_fee, consultation_types, sub_specialization, verification_status, training_institution, training_country, practice_country, approved_at",
      )
      .eq("id", doctorId)
      .maybeSingle(),
    supabase
      .from("doctor_directory_profiles")
      .select("slug, publication_status")
      .eq("doctor_id", doctorId)
      .maybeSingle(),
    supabase.from("doctor_specializations").select("is_primary, specializations(name)").eq("doctor_id", doctorId),
    supabase.from("doctor_qualifications").select("id, qualification, institution_name").eq("doctor_id", doctorId),
  ]);
  return {
    profile: profile.data,
    directory: directory.data,
    specialties: (specs.data ?? []).map((s) => ({
      primary: s.is_primary,
      name: (s.specializations as { name: string } | null)?.name ?? "",
    })),
    qualifications: quals.data ?? [],
  };
}

/** The clinic's medicine list for prescribing: names and whether the pharmacy has it in date. */
export async function getMedicineCatalogue() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("medicine_catalogue");
  return (data ?? []).map((m) => ({
    name: m.name,
    generic_name: m.generic_name,
    category: m.category,
    in_stock: m.in_stock,
  }));
}
