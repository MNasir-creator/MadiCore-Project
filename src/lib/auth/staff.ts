import "server-only";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { homePathFor } from "@/lib/auth/redirects";
import { allowedAdminSlugs } from "@/lib/navigation";

const STAFF = ["admin", "receptionist", "pharmacist"];

/**
 * Server-side guard for an admin-portal screen. Pages render alongside the layout, so each page
 * checks for itself instead of relying on the layout's gate. Returns the user's context.
 */
export async function requireAdminSection(slug: string) {
  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=/admin/${slug}`);
  if (ctx.accountStatus !== "active" || !ctx.roles.some((r) => STAFF.includes(r))) redirect(homePathFor(ctx));
  if (!allowedAdminSlugs(ctx.roles).includes(slug)) redirect("/admin/dashboard");
  return ctx;
}
