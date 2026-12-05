"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { bookingSchema, cancelSchema, rescheduleSchema } from "@/lib/validation/booking";
import { patientProfileSchema } from "@/lib/validation/profile";
import { createLoginSchema } from "@/lib/validation/guest";
import { friendlyAuthError } from "@/lib/auth/errors";
import { deliverSoon } from "@/services/notifications/outbox";

export async function bookAppointment(input: unknown): Promise<ActionResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a time and try again." };
  const v = parsed.data;

  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=/doctors/${v.doctorSlug}`);
  if (!ctx.patientId)
    return { ok: false, error: "Bookings need a patient account. Sign in with your patient account." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("book_appointment", {
    p_doctor_id: v.doctorId,
    p_starts_at: v.startsAt,
    p_type: v.type,
    p_reason: v.reason || undefined,
  });
  if (error || !data) return { ok: false, error: friendlyDbError(error, "We couldn't book that time. Try again.") };

  deliverSoon();
  revalidatePath(`/doctors/${v.doctorSlug}`);
  revalidatePath("/patient", "layout");
  redirect(`/patient/appointments?booked=${data}`);
}

export async function cancelAppointment(input: unknown): Promise<ActionResult> {
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted field.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", {
    p_appointment_id: parsed.data.appointmentId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't cancel this appointment. Try again.") };
  deliverSoon();
  revalidatePath("/patient", "layout");
  return { ok: true, message: "Appointment cancelled." };
}

export async function rescheduleAppointment(input: unknown): Promise<ActionResult> {
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a new time and try again." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reschedule_appointment", {
    p_appointment_id: parsed.data.appointmentId,
    p_new_starts_at: parsed.data.startsAt,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't move this appointment. Try again.") };
  deliverSoon();
  revalidatePath("/patient", "layout");
  redirect(`/patient/appointments?rescheduled=${parsed.data.appointmentId}`);
}

export async function markAllNotificationsRead() {
  const supabase = await createClient();
  await supabase.rpc("mark_all_notifications_read");
  revalidatePath("/patient", "layout");
}

export async function updatePatientProfile(input: unknown): Promise<ActionResult> {
  const parsed = patientProfileSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const ctx = await getAuthContext();
  if (!ctx?.patientId) return { ok: false, error: "Your session has ended. Sign in again." };
  const v = parsed.data;
  const supabase = await createClient();

  const [profile, patient, prefs] = await Promise.all([
    supabase.from("profiles").update({ full_name: v.fullName, phone: v.phone }).eq("id", ctx.userId),
    supabase
      .from("patient_profiles")
      .update({
        date_of_birth: v.dateOfBirth,
        gender: v.gender,
        address: v.address,
        city: v.city,
        emergency_contact_name: v.emergencyContactName,
        emergency_contact_phone: v.emergencyContactPhone,
        allergies: v.allergies,
        medical_history: v.medicalHistory,
      })
      .eq("user_id", ctx.userId),
    supabase
      .from("notification_preferences")
      .update({ email_enabled: v.emailEnabled, sms_enabled: false /* SMS is not offered until a provider is set up */ })
      .eq("user_id", ctx.userId),
  ]);
  if (profile.error || patient.error || prefs.error)
    return { ok: false, error: "Your changes couldn't be saved. Try again." };
  revalidatePath("/patient", "layout");
  return { ok: true, message: "Profile saved." };
}

/**
 * A guest (anonymous account) adds an email and password, keeping their bookings and history.
 * With email confirmation off the email applies at once; otherwise Supabase sends a link first.
 */
export async function createLogin(input: unknown): Promise<ActionResult> {
  const parsed = createLoginSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const ctx = await getAuthContext();
  if (!ctx?.isGuest) return { ok: false, error: "Your account already has a login." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.updateUser({ email: parsed.data.email });
  if (error) {
    if (error.code === "email_exists" || error.code === "user_already_exists")
      return {
        ok: false,
        error: "That email already has an account. Sign out and sign in with it instead.",
        fieldErrors: { email: "Already registered" },
      };
    return { ok: false, error: friendlyAuthError(error.message, error.code) };
  }
  if (data.user?.email !== parsed.data.email) {
    return {
      ok: true,
      message:
        "Check your inbox and open the confirmation link. Then use “Forgot password” on the sign-in page to set your password.",
    };
  }
  const { error: pwError } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (pwError) return { ok: false, error: friendlyAuthError(pwError.message, pwError.code) };
  revalidatePath("/patient", "layout");
  return {
    ok: true,
    message: "Your login is ready. You can now sign in from any device with this email and password.",
  };
}
