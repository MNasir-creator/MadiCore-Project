import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { canEnterPortal, homePathFor, type portalAccess } from "@/lib/auth/redirects";

/**
 * Server-side authorisation for a portal. Runs on every request (inside Suspense). Anyone who
 * isn't allowed is sent to their own workspace. RLS still protects every query underneath.
 */
export async function RoleGate({ portal, children }: { portal: keyof typeof portalAccess; children: React.ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=/${portal}/dashboard`);
  if (!canEnterPortal(ctx, portal)) redirect(homePathFor(ctx));
  return <>{children}</>;
}
