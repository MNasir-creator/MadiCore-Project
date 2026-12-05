import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";

/**
 * Opens an applicant's credential document through a 60-second signed URL.
 * Admin only; the storage policy enforces the same rule, and each view is audit-logged.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/doctors/credential/[id]">) {
  const { id } = await ctx.params;
  const auth = await getAuthContext();
  if (!auth || !auth.roles.includes("admin") || auth.accountStatus !== "active")
    return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: app } = await supabase
    .from("doctor_applications")
    .select("id, credential_document_path")
    .eq("id", id)
    .maybeSingle();
  if (!app?.credential_document_path) return new NextResponse("Not found", { status: 404 });

  const { data, error } = await supabase.storage
    .from("doctor-credentials")
    .createSignedUrl(app.credential_document_path, 60);
  if (error || !data?.signedUrl) return new NextResponse("Not found", { status: 404 });

  await supabase.rpc("record_access_event", {
    p_action: "doctor_credential.view",
    p_entity_type: "doctor_application",
    p_entity_id: app.id,
  });
  const res = NextResponse.redirect(data.signedUrl, 303);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
