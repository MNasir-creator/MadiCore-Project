"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { idSchema, publicationSchema, rejectApplicationSchema } from "@/lib/validation/doctor";

async function isAdmin() {
  const ctx = await getAuthContext();
  return Boolean(ctx && ctx.accountStatus === "active" && ctx.roles.includes("admin"));
}
const NOT_ADMIN: ActionResult = { ok: false, error: "Only an administrator can do this." };

export async function approveApplication(input: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  if (!(await isAdmin())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_doctor_application", { p_application_id: parsed.data.id });
  if (error)
    return {
      ok: false,
      error: friendlyDbError(error, "We couldn't approve this application. It may already have been reviewed."),
    };
  revalidatePath("/admin/doctors");
  return {
    ok: true,
    message: "Approved. The doctor can now sign in, add their hours, and you can publish their profile.",
  };
}

export async function rejectApplication(input: unknown): Promise<ActionResult> {
  const parsed = rejectApplicationSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted field.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!(await isAdmin())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_doctor_application", {
    p_application_id: parsed.data.applicationId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't reject this application. Try again.") };
  revalidatePath("/admin/doctors");
  return { ok: true, message: "Application rejected. The applicant can see your reason." };
}

export async function setPublication(input: unknown): Promise<ActionResult> {
  const parsed = publicationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Reload the page and try again." };
  if (!(await isAdmin())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_directory_publication", {
    p_doctor_id: parsed.data.doctorId,
    p_status: parsed.data.status,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't change the listing. Try again.") };
  revalidatePath("/admin/doctors");
  revalidateTag("directory", "max");
  return {
    ok: true,
    message:
      parsed.data.status === "published"
        ? "Profile is now listed in Find a doctor."
        : "Profile removed from Find a doctor.",
  };
}
