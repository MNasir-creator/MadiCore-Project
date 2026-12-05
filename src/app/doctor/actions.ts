"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import {
  appointmentStatusSchema,
  availabilitySchema,
  consultationSchema,
  doctorCancelSchema,
  doctorProfileSchema,
  idSchema,
  prescriptionHeaderSchema,
  prescriptionItemSchema,
  timeOffSchema,
} from "@/lib/validation/doctor";
import { addDays, karachiMidnight } from "@/services/doctors/portal";
import { deliverSoon } from "@/services/notifications/outbox";

/** Every action re-checks the role on the server; RLS and the database functions check again. */
async function requireDoctor() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/doctor/dashboard");
  if (!ctx.doctorId || !ctx.roles.includes("doctor") || ctx.accountStatus !== "active") return null;
  return { ...ctx, doctorId: ctx.doctorId };
}
const NOT_DOCTOR: ActionResult = { ok: false, error: "Only an approved doctor can do this." };
const invalid = (issues: { path: PropertyKey[]; message: string }[]): ActionResult => ({
  ok: false,
  error: "Check the highlighted fields.",
  fieldErrors: fieldErrorsFrom(issues),
});

// --- Appointments ------------------------------------------------------------
export async function setAppointmentStatus(input: unknown): Promise<ActionResult> {
  const parsed = appointmentStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That change isn't allowed." };
  if (!(await requireDoctor())) return NOT_DOCTOR;
  const supabase = await createClient();
  const { error } = await supabase.rpc("doctor_set_appointment_status", {
    p_appointment_id: parsed.data.appointmentId,
    p_status: parsed.data.status,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't update this appointment. Try again.") };
  deliverSoon();
  revalidatePath("/doctor", "layout");
  const done = {
    confirmed: "confirmed",
    checked_in: "checked in",
    completed: "completed",
    no_show: "marked as missed",
  };
  return { ok: true, message: `Appointment ${done[parsed.data.status]}.` };
}

export async function cancelAsDoctor(input: unknown): Promise<ActionResult> {
  const parsed = doctorCancelSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireDoctor())) return NOT_DOCTOR;
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", {
    p_appointment_id: parsed.data.appointmentId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't cancel this appointment. Try again.") };
  deliverSoon();
  revalidatePath("/doctor", "layout");
  return { ok: true, message: "Appointment cancelled. The patient has been notified." };
}

// --- Consultation ------------------------------------------------------------
export async function saveConsultation(input: unknown): Promise<ActionResult> {
  const parsed = consultationSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const v = parsed.data;
  const supabase = await createClient();

  const { data: appt } = await supabase
    .from("appointments")
    .select("id, patient_id, status")
    .eq("id", v.appointmentId)
    .eq("doctor_id", doctor.doctorId)
    .maybeSingle();
  if (!appt) return { ok: false, error: "Appointment not found." };

  const fields = {
    diagnosis: v.diagnosis,
    clinical_notes: v.clinicalNotes,
    treatment_plan: v.treatmentPlan,
    follow_up_date: v.followUpDate,
  };
  const { data: existing } = await supabase
    .from("consultations")
    .select("id")
    .eq("appointment_id", v.appointmentId)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("consultations").update(fields).eq("id", existing.id)
    : await supabase
        .from("consultations")
        .insert({ ...fields, appointment_id: appt.id, patient_id: appt.patient_id, doctor_id: doctor.doctorId });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Notes can be written once the appointment is confirmed." };
    return { ok: false, error: "We couldn't save the consultation. Try again." };
  }
  revalidatePath("/doctor", "layout");
  return { ok: true, message: "Consultation saved." };
}

// --- Prescriptions -----------------------------------------------------------
export async function startPrescription(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input); // consultation id
  if (!parsed.success) return { ok: false, error: "Save the consultation first." };
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const supabase = await createClient();
  const { data: consult } = await supabase
    .from("consultations")
    .select("id, patient_id, diagnosis")
    .eq("id", parsed.data.id)
    .eq("doctor_id", doctor.doctorId)
    .maybeSingle();
  if (!consult) return { ok: false, error: "Save the consultation first." };

  const { data: draft } = await supabase
    .from("prescriptions")
    .select("id")
    .eq("consultation_id", consult.id)
    .eq("status", "draft")
    .maybeSingle();
  if (draft) redirect(`/doctor/prescriptions/${draft.id}`);

  const { data, error } = await supabase
    .from("prescriptions")
    .insert({
      patient_id: consult.patient_id,
      doctor_id: doctor.doctorId,
      consultation_id: consult.id,
      diagnosis: consult.diagnosis,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "We couldn't start a prescription. Try again." };
  revalidatePath("/doctor", "layout");
  redirect(`/doctor/prescriptions/${data.id}`);
}

export async function savePrescriptionHeader(input: unknown): Promise<ActionResult> {
  const parsed = prescriptionHeaderSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prescriptions")
    .update({ diagnosis: parsed.data.diagnosis, instructions: parsed.data.instructions })
    .eq("id", parsed.data.prescriptionId)
    .eq("doctor_id", doctor.doctorId)
    .eq("status", "draft")
    .select("id");
  if (error || !data?.length) return { ok: false, error: "Only a draft prescription can be changed." };
  revalidatePath(`/doctor/prescriptions/${parsed.data.prescriptionId}`);
  return { ok: true, message: "Saved." };
}

export async function addPrescriptionItem(input: unknown): Promise<ActionResult> {
  const parsed = prescriptionItemSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireDoctor())) return NOT_DOCTOR;
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("prescription_items").insert({
    prescription_id: v.prescriptionId,
    medicine_name: v.medicineName,
    dosage: v.dosage,
    frequency: v.frequency,
    route: v.route,
    duration: v.duration,
    instructions: v.instructions,
  });
  if (error) return { ok: false, error: "Only a draft prescription can be changed." };
  revalidatePath(`/doctor/prescriptions/${v.prescriptionId}`);
  return { ok: true, message: "Medicine added." };
}

export async function removePrescriptionItem(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  if (!(await requireDoctor())) return NOT_DOCTOR;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prescription_items")
    .delete()
    .eq("id", parsed.data.id)
    .select("prescription_id");
  if (error || !data?.length) return { ok: false, error: "Only a draft prescription can be changed." };
  revalidatePath(`/doctor/prescriptions/${data[0]!.prescription_id}`);
  return { ok: true };
}

export async function deleteDraftPrescription(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const supabase = await createClient();
  await supabase.from("prescription_items").delete().eq("prescription_id", parsed.data.id);
  const { data, error } = await supabase
    .from("prescriptions")
    .delete()
    .eq("id", parsed.data.id)
    .eq("status", "draft")
    .select("id");
  if (error || !data?.length) return { ok: false, error: "Only a draft prescription can be deleted." };
  revalidatePath("/doctor", "layout");
  redirect("/doctor/prescriptions?deleted=1");
}

export async function finalizePrescription(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  if (!(await requireDoctor())) return NOT_DOCTOR;
  const supabase = await createClient();
  const { error } = await supabase.rpc("finalize_prescription", { p_prescription_id: parsed.data.id });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't finalise this prescription. Try again.") };
  deliverSoon();
  revalidatePath("/doctor", "layout");
  revalidatePath("/patient/prescriptions");
  return { ok: true, message: "Prescription finalised and shared with the patient." };
}

// --- Availability ------------------------------------------------------------
export async function addAvailability(input: unknown): Promise<ActionResult> {
  const parsed = availabilitySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const v = parsed.data;
  const supabase = await createClient();

  const { data: sameDay } = await supabase
    .from("doctor_availability")
    .select("start_time, end_time")
    .eq("doctor_id", doctor.doctorId)
    .eq("day_of_week", v.dayOfWeek)
    .eq("is_active", true);
  const overlaps = (sameDay ?? []).some(
    (b) => v.startTime < b.end_time.slice(0, 5) && b.start_time.slice(0, 5) < v.endTime,
  );
  if (overlaps)
    return {
      ok: false,
      error: "This overlaps hours you already have that day.",
      fieldErrors: { startTime: "Overlaps an existing block." },
    };

  const { error } = await supabase.from("doctor_availability").insert({
    doctor_id: doctor.doctorId,
    day_of_week: v.dayOfWeek,
    start_time: v.startTime,
    end_time: v.endTime,
    slot_duration_minutes: v.slotMinutes,
    consultation_type: v.consultationType,
    clinic_location_id: v.consultationType === "in_person" ? v.clinicLocationId : v.clinicLocationId || null,
  });
  if (error) return { ok: false, error: "We couldn't save these hours. Try again." };
  revalidatePath("/doctor/availability");
  revalidateTag("directory", "max");
  return { ok: true, message: "Hours added." };
}

export async function toggleAvailability(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("doctor_availability")
    .select("is_active")
    .eq("id", parsed.data.id)
    .eq("doctor_id", doctor.doctorId)
    .maybeSingle();
  if (!row) return { ok: false, error: "Not found." };
  const { error } = await supabase
    .from("doctor_availability")
    .update({ is_active: !row.is_active })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, error: "We couldn't update these hours." };
  revalidatePath("/doctor/availability");
  revalidateTag("directory", "max");
  return { ok: true };
}

export async function deleteAvailability(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const supabase = await createClient();
  const { error } = await supabase
    .from("doctor_availability")
    .delete()
    .eq("id", parsed.data.id)
    .eq("doctor_id", doctor.doctorId);
  if (error) return { ok: false, error: "We couldn't remove these hours." };
  revalidatePath("/doctor/availability");
  revalidateTag("directory", "max");
  return { ok: true, message: "Hours removed. Existing bookings are not affected." };
}

export async function addTimeOff(input: unknown): Promise<ActionResult> {
  const parsed = timeOffSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const v = parsed.data;
  const supabase = await createClient();
  const startsAt = karachiMidnight(v.startDate);
  const endsAt = karachiMidnight(addDays(v.endDate, 1));
  if (endsAt.getTime() <= Date.now())
    return { ok: false, error: "Choose dates in the future.", fieldErrors: { endDate: "This is in the past." } };

  const { count } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("doctor_id", doctor.doctorId)
    .in("status", ["pending", "confirmed"])
    .gte("starts_at", startsAt.toISOString())
    .lt("starts_at", endsAt.toISOString());

  const { error } = await supabase.from("doctor_time_off").insert({
    doctor_id: doctor.doctorId,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    reason: v.reason,
  });
  if (error) return { ok: false, error: "We couldn't save this time off." };
  revalidatePath("/doctor/availability");
  return {
    ok: true,
    message: count
      ? `Time off saved. You still have ${count} booking${count === 1 ? "" : "s"} in this period: cancel or keep ${count === 1 ? "it" : "them"} from your calendar.`
      : "Time off saved. Patients can't book these days.",
  };
}

export async function deleteTimeOff(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const supabase = await createClient();
  const { error } = await supabase
    .from("doctor_time_off")
    .delete()
    .eq("id", parsed.data.id)
    .eq("doctor_id", doctor.doctorId);
  if (error) return { ok: false, error: "We couldn't remove this time off." };
  revalidatePath("/doctor/availability");
  return { ok: true };
}

// --- Profile -----------------------------------------------------------------
export async function updateDoctorProfile(input: unknown): Promise<ActionResult> {
  const parsed = doctorProfileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const doctor = await requireDoctor();
  if (!doctor) return NOT_DOCTOR;
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("doctor_profiles")
    .update({
      biography: v.biography,
      languages: v.languages,
      consultation_fee: v.consultationFee,
      consultation_types: v.consultationTypes,
      sub_specialization: v.subSpecialization,
    })
    .eq("id", doctor.doctorId);
  if (error) return { ok: false, error: "We couldn't save your profile. Try again." };
  revalidatePath("/doctor/profile");
  revalidateTag("directory", "max");
  return { ok: true, message: "Profile saved. Public changes appear in the directory straight away." };
}

export async function voidPrescription(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ id: z.uuid(), reason: z.string().trim().min(3, "Give a short reason.").max(300) })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireDoctor())) return NOT_DOCTOR;
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_prescription", {
    p_prescription_id: parsed.data.id,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't withdraw this prescription.") };
  deliverSoon();
  revalidatePath("/doctor", "layout");
  revalidatePath("/patient/prescriptions");
  return { ok: true, message: "Prescription withdrawn. The patient has been told." };
}
