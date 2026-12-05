import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirects";

/**
 * PKCE callback for email confirmation and password recovery links (default email templates).
 * Supabase has already verified the email before redirecting here, so if the code exchange
 * fails (e.g. the link was opened on a different device), we still tell the user they can sign in.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/");
  const isRecovery = next.startsWith("/update-password");

  if (searchParams.get("error")) {
    const target = isRecovery ? "/forgot-password?error=link_invalid" : "/login?error=link_invalid";
    return NextResponse.redirect(new URL(target, origin));
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  const fallback = isRecovery ? "/forgot-password?error=other_device" : "/login?notice=email_confirmed";
  return NextResponse.redirect(new URL(fallback, origin));
}
