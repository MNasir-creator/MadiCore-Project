import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AuthContext } from "@/lib/auth/redirects";

/**
 * The verified current user and their roles, or null when signed out.
 * Identity comes from a verified JWT (getClaims), never from editable user_metadata.
 * Roles come from the database via get_my_context(). Cached per request.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims?.sub) return null;

  const { data, error } = await supabase.rpc("get_my_context");
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const ctx = data as Record<string, unknown>;

  return {
    userId: String(ctx.user_id),
    fullName: String(ctx.full_name ?? ""),
    accountStatus: (ctx.account_status as AuthContext["accountStatus"]) ?? "active",
    roles: Array.isArray(ctx.roles) ? (ctx.roles as AuthContext["roles"]) : [],
    patientId: (ctx.patient_id as string | null) ?? null,
    doctorId: (ctx.doctor_id as string | null) ?? null,
    applicationStatus: (ctx.application_status as AuthContext["applicationStatus"]) ?? null,
    isGuest: ctx.is_guest === true,
  };
});
