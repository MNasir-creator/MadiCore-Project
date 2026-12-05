import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Chat queries. Everything runs as the signed-in user: RLS returns only conversations they take
 * part in. Administrators have no automatic access to chats.
 */
export type Side = "patient" | "doctor";

async function names(side: Side, rows: { patient_id: string; doctor_id: string }[]) {
  const supabase = await createClient();
  const out = new Map<string, string>();
  if (rows.length === 0) return out;
  if (side === "patient") {
    const { data } = await supabase
      .from("doctor_directory_profiles")
      .select("doctor_id, display_name")
      .in("doctor_id", [...new Set(rows.map((r) => r.doctor_id))]);
    for (const d of data ?? []) out.set(d.doctor_id, d.display_name);
  } else {
    const { data: pats } = await supabase
      .from("patient_profiles")
      .select("id, user_id")
      .in("id", [...new Set(rows.map((r) => r.patient_id))]);
    const { data: people } = pats?.length
      ? await supabase
          .from("profiles")
          .select("id, full_name")
          .in(
            "id",
            pats.map((p) => p.user_id),
          )
      : { data: [] };
    const byUser = new Map((people ?? []).map((p) => [p.id, p.full_name]));
    for (const p of pats ?? []) out.set(p.id, byUser.get(p.user_id) || "Patient");
  }
  return out;
}

export async function getConversations(side: Side, userId: string) {
  const supabase = await createClient();
  const { data: convs } = await supabase
    .from("conversations")
    .select("id, patient_id, doctor_id, conversation_status, created_at")
    .order("created_at", { ascending: false });
  const list = convs ?? [];
  const ids = list.map((c) => c.id);
  const [{ data: recent }, nameMap] = await Promise.all([
    ids.length
      ? supabase
          .from("chat_messages")
          .select("conversation_id, sender_id, message_content, attachment_path, read_at, created_at")
          .in("conversation_id", ids)
          .order("created_at", { ascending: false })
          .limit(500)
      : Promise.resolve({ data: [] as never[] }),
    names(side, list),
  ]);
  const last = new Map<string, { text: string; at: string; mine: boolean }>();
  const unread = new Map<string, number>();
  for (const m of recent ?? []) {
    if (!last.has(m.conversation_id))
      last.set(m.conversation_id, {
        text: m.message_content ?? "Attachment",
        at: m.created_at,
        mine: m.sender_id === userId,
      });
    if (m.sender_id !== userId && !m.read_at) unread.set(m.conversation_id, (unread.get(m.conversation_id) ?? 0) + 1);
  }
  return list
    .map((c) => ({
      id: c.id,
      otherId: side === "patient" ? c.doctor_id : c.patient_id,
      name: nameMap.get(side === "patient" ? c.doctor_id : c.patient_id) ?? (side === "patient" ? "Doctor" : "Patient"),
      last: last.get(c.id) ?? null,
      unread: unread.get(c.id) ?? 0,
      createdAt: c.created_at,
    }))
    .sort((a, b) => (b.last?.at ?? b.createdAt).localeCompare(a.last?.at ?? a.createdAt));
}
export type ConversationSummary = Awaited<ReturnType<typeof getConversations>>[number];

/** People the user may start a conversation with: a booking exists and the doctor is a real account. */
export async function getMessageable(side: Side, existing: Set<string>) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("patient_id, doctor_id, is_demo")
    .in("status", ["pending", "confirmed", "checked_in", "completed"])
    .eq("is_demo", false);
  const rows = (data ?? []).filter((a) => !existing.has(side === "patient" ? a.doctor_id : a.patient_id));
  const unique = [...new Map(rows.map((r) => [side === "patient" ? r.doctor_id : r.patient_id, r])).values()];
  const nameMap = await names(side, unique);
  return unique
    .map((r) => {
      const id = side === "patient" ? r.doctor_id : r.patient_id;
      return { id, name: nameMap.get(id) ?? (side === "patient" ? "Doctor" : "Patient") };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getThread(conversationId: string, userId: string) {
  const supabase = await createClient();
  const { data: conv } = await supabase
    .from("conversations")
    .select("id, patient_id, doctor_id, conversation_status")
    .eq("id", conversationId)
    .maybeSingle();
  if (!conv) return null;
  const { data: messages } = await supabase
    .from("chat_messages")
    .select("id, sender_id, message_content, attachment_path, read_at, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(200);
  // Opening the thread reads everything in it.
  await Promise.all([
    supabase
      .from("chat_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .neq("sender_id", userId)
      .is("read_at", null),
    supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .like("link_path", `%/messages?c=${conversationId}`)
      .eq("is_read", false),
  ]);
  return { conversation: conv, messages: (messages ?? []).reverse() };
}
export type ThreadMessage = NonNullable<Awaited<ReturnType<typeof getThread>>>["messages"][number];
