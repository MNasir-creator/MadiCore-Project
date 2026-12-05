"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { homePathFor, safeNextPath } from "@/lib/auth/redirects";
import { siteOrigin } from "@/lib/auth/origin";
import { friendlyAuthError } from "@/lib/auth/errors";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import {
  doctorApplicationSchema,
  loginSchema,
  passwordResetRequestSchema,
  patientRegistrationSchema,
} from "@/lib/validation/auth";
import { z } from "zod";
import { newPassword } from "@/lib/validation/common";

export async function signIn(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: friendlyAuthError(error.message, error.code) };

  const ctx = await getAuthContext();
  if (!ctx) return { ok: false, error: "We couldn't load your account. Try again." };
  if (ctx.accountStatus !== "active") {
    await supabase.auth.signOut();
    return { ok: false, error: "This account is not active. Contact the clinic." };
  }
  redirect(safeNextPath(next, homePathFor(ctx)));
}

export async function signUpPatient(input: unknown): Promise<ActionResult> {
  const parsed = patientRegistrationSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const v = parsed.data;

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/patient/dashboard`,
      // Only used to fill the patient profile. Roles are assigned by the database, never from this.
      data: {
        signup_type: "patient",
        full_name: v.fullName,
        phone: v.phone,
        date_of_birth: v.dateOfBirth,
        gender: v.gender ?? null,
      },
    },
  });
  if (error) return { ok: false, error: friendlyAuthError(error.message, error.code) };
  // With email confirmation switched off, Supabase signs the person in straight away.
  if (data.session) redirect("/patient/dashboard?welcome=1");
  // Same response whether or not the email already had an account (no enumeration).
  redirect("/check-email?for=patient");
}

export async function applyAsDoctor(input: unknown): Promise<ActionResult> {
  const parsed = doctorApplicationSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const v = parsed.data;

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/application`,
      // Creates a PENDING application only. Doctor access is granted by an administrator.
      data: {
        signup_type: "doctor_applicant",
        full_name: v.fullName,
        phone: v.phone,
        professional_title: v.professionalTitle,
        specialization_slug: v.specialization,
        qualifications: v.qualifications
          .split(/\r?\n|,/)
          .map((q) => q.trim())
          .filter(Boolean)
          .slice(0, 12),
        institution: v.institution,
        experience_years: String(v.experienceYears),
        license_number: v.licenseNumber,
        training_country: v.trainingCountry,
        practice_country: v.practiceCountry,
      },
    },
  });
  if (error) return { ok: false, error: friendlyAuthError(error.message, error.code) };
  if (data.session) redirect("/application");
  redirect("/check-email?for=doctor");
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = passwordResetRequestSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Enter a valid email address.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/update-password`,
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit"))
    return { ok: false, error: friendlyAuthError(error.message, error.code) };
  // Always the same answer, whether or not the email is registered.
  return { ok: true, message: "If an account uses that email, a reset link is on its way. Check your inbox." };
}

const updatePasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match" });

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = updatePasswordSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: "Your reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: friendlyAuthError(error.message, error.code) };
  const ctx = await getAuthContext();
  redirect(ctx ? homePathFor(ctx) : "/login");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?notice=signed_out");
}
