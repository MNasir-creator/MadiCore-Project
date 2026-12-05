import type { AppRole } from "@/lib/auth/types";

export interface AuthContext {
  userId: string;
  fullName: string;
  accountStatus: "active" | "suspended" | "deactivated";
  roles: AppRole[];
  patientId: string | null;
  doctorId: string | null;
  applicationStatus: "pending_verification" | "approved" | "rejected" | "withdrawn" | null;
  /** booked without registering (anonymous account); can add an email and password later */
  isGuest?: boolean;
}

/** Where a user lands after signing in. Most privileged workspace first. */
export function homePathFor(ctx: AuthContext): string {
  if (ctx.accountStatus !== "active") return "/login?error=account_inactive";
  if (ctx.roles.includes("admin") || ctx.roles.includes("receptionist") || ctx.roles.includes("pharmacist"))
    return "/admin/dashboard";
  if (ctx.roles.includes("doctor") && ctx.doctorId) return "/doctor/dashboard";
  if (ctx.applicationStatus && ctx.applicationStatus !== "approved") return "/application";
  if (ctx.roles.includes("patient")) return "/patient/dashboard";
  return "/application";
}

/**
 * Only same-site relative paths are accepted as `next` targets, to prevent open redirects
 * (e.g. `//evil.example` or `https://evil.example`).
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}

/** Which roles may enter each portal. */
export const portalAccess: Record<"patient" | "doctor" | "admin", AppRole[]> = {
  patient: ["patient"],
  doctor: ["doctor"],
  admin: ["admin", "receptionist", "pharmacist"],
};

export function canEnterPortal(ctx: AuthContext, portal: keyof typeof portalAccess): boolean {
  if (ctx.accountStatus !== "active") return false;
  if (portal === "doctor") return ctx.roles.includes("doctor") && ctx.doctorId !== null;
  return portalAccess[portal].some((r) => ctx.roles.includes(r));
}
