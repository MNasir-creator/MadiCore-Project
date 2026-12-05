"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { guestBookingSchema } from "@/lib/validation/guest";
import { deliverSoon } from "@/services/notifications/outbox";

/**
 * Books without registration. A guest gets a private anonymous account (so the booking is protected
 * by the same rules as any patient's) and can add an email and password later to keep it.
 */
export async function bookAsGuest(input: unknown): Promise<ActionResult> {
  const parsed = guestBookingSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const v = parsed.data;
  const supabase = await createClient();

  let ctx = await getAuthContext();
  if (ctx && !ctx.patientId)
    return { ok: false, error: "You're signed in with a staff or doctor account. Sign out to book as a patient." };
  if (!ctx) {
    const { error } = await supabase.auth.signInAnonymously({
      options: { data: { signup_type: "patient", full_name: v.fullName, phone: v.phone } },
    });
    if (error) {
      if (error.code === "anonymous_provider_disabled")
        return { ok: false, error: "Booking without an account isn't switched on yet. Please sign in or register." };
      if (error.code === "over_request_rate_limit")
        return { ok: false, error: "Too many bookings from this connection. Wait a little and try again." };
      return { ok: false, error: "We couldn't start your booking. Try again in a moment." };
    }
    ctx = await getAuthContext();
    if (!ctx?.patientId) return { ok: false, error: "We couldn't start your booking. Try again in a moment." };
  }

  const { data, error } = await supabase.rpc("book_appointment", {
    p_doctor_id: v.doctorId,
    p_starts_at: v.startsAt,
    p_type: v.type,
    p_reason: v.reason || undefined,
  });
  if (error || !data) return { ok: false, error: friendlyDbError(error, "We couldn't book that time. Try again.") };
  deliverSoon();
  revalidatePath("/patient", "layout");
  redirect(`/patient/appointments?booked=${data}`);
}
