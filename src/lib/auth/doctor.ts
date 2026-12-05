import "server-only";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";

/** The signed-in doctor's id for doctor-portal pages (the layout's RoleGate already checked the role). */
export async function requireDoctorId() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/doctor/dashboard");
  if (!ctx.doctorId || !ctx.roles.includes("doctor")) redirect("/");
  return ctx.doctorId;
}
