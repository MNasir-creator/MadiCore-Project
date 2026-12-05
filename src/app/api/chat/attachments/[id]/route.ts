import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Opens a chat attachment through a 60-second signed link. RLS: participants only. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/chat/attachments/[id]">) {
  const { id } = await ctx.params;
  const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!UUID.test(id) || !(await getAuthContext())) return notFound();
  const supabase = await createClient();
  const { data: msg } = await supabase.from("chat_messages").select("attachment_path").eq("id", id).maybeSingle();
  if (!msg?.attachment_path) return notFound();
  const { data } = await supabase.storage.from("chat-attachments").createSignedUrl(msg.attachment_path, 60);
  if (!data?.signedUrl) return notFound();
  const res = NextResponse.redirect(data.signedUrl, 303);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
