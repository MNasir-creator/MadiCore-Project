"use server";

import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { contactSchema } from "@/lib/validation/contact";

export async function submitContactMessage(input: unknown): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const supabase = await createClient();
  const { error } = await supabase.from("contact_messages").insert(parsed.data);
  if (error) return { ok: false, error: "Your message couldn't be sent. Try again in a moment." };
  return { ok: true, message: "Message sent. We'll reply by email within two working days." };
}
