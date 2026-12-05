"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import type { ActionResult } from "@/lib/actions/result";
import { deliverSoon } from "@/services/notifications/outbox";

const uuid = z.uuid();
/** <conversation>/<message>/<safe file name> — the database checks the same rule. */
const ATTACHMENT = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,100}$/;

const sendSchema = z
  .object({
    conversationId: uuid,
    id: uuid,
    content: z
      .string()
      .max(4000, "Messages can be up to 4,000 characters.")
      .transform((s) => s.trim()),
    attachmentPath: z.string().regex(ATTACHMENT).nullable().optional(),
  })
  .refine((v) => v.content.length > 0 || v.attachmentPath, { message: "Write a message or attach a file." })
  .refine((v) => !v.attachmentPath || v.attachmentPath.startsWith(`${v.conversationId}/${v.id}/`), {
    message: "That attachment doesn't belong to this message.",
  });

export interface SentMessage {
  id: string;
  sender_id: string;
  message_content: string | null;
  attachment_path: string | null;
  read_at: string | null;
  created_at: string;
}

export async function sendMessage(input: unknown): Promise<ActionResult<SentMessage>> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your message." };
  const ctx = await getAuthContext();
  if (!ctx || ctx.accountStatus !== "active") return { ok: false, error: "Your session has ended. Sign in again." };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      id: v.id,
      conversation_id: v.conversationId,
      sender_id: ctx.userId,
      message_content: v.content || null,
      attachment_path: v.attachmentPath ?? null,
    })
    .select("id, sender_id, message_content, attachment_path, read_at, created_at")
    .single();
  if (error || !data) {
    if (error?.code === "42501") return { ok: false, error: "You can't send messages in this conversation." };
    return { ok: false, error: friendlyDbError(error, "Your message wasn't sent. Try again.") };
  }
  deliverSoon();
  return { ok: true, data };
}

export async function markConversationRead(input: unknown): Promise<void> {
  const parsed = uuid.safeParse(input);
  const ctx = await getAuthContext();
  if (!parsed.success || !ctx) return;
  const supabase = await createClient();
  await Promise.all([
    supabase
      .from("chat_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", parsed.data)
      .neq("sender_id", ctx.userId)
      .is("read_at", null),
    supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", ctx.userId)
      .like("link_path", `%/messages?c=${parsed.data}`)
      .eq("is_read", false),
  ]);
}

export async function startConversation(input: unknown): Promise<ActionResult> {
  const parsed = uuid.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose who to message." };
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const base = ctx.doctorId && ctx.roles.includes("doctor") ? "/doctor" : "/patient";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_conversation", { p_with: parsed.data });
  if (error || !data) return { ok: false, error: friendlyDbError(error, "We couldn't open this conversation.") };
  redirect(`${base}/messages?c=${data}`);
}
