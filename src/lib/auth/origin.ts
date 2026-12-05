import "server-only";
import { headers } from "next/headers";

/**
 * Base URL for links in auth emails. Prefers the request origin (so preview deployments work),
 * falling back to NEXT_PUBLIC_SITE_URL. Supabase still only redirects to allow-listed URLs.
 */
export async function siteOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin && /^https?:\/\/[^/]+$/.test(origin)) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}
