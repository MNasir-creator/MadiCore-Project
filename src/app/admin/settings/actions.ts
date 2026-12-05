"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import type { ActionResult } from "@/lib/actions/result";
import { FACTORS } from "@/lib/matching/score";

const percent = z.coerce
  .number("Enter a number.")
  .int("Use whole numbers.")
  .min(0, "At least 0.")
  .max(100, "At most 100.");
const weightsSchema = z
  .object(Object.fromEntries(FACTORS.map((f) => [f, percent])) as Record<(typeof FACTORS)[number], typeof percent>)
  .refine((w) => Object.values(w).reduce((a, b) => a + b, 0) === 100, {
    message: "The weights must add up to 100%.",
    path: ["total"],
  });

export async function saveMatchingWeights(input: unknown): Promise<ActionResult> {
  const ctx = await getAuthContext();
  if (!ctx || ctx.accountStatus !== "active" || !ctx.roles.includes("admin"))
    return { ok: false, error: "Only an administrator can change this." };
  const parsed = weightsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the weights." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_matching_weights", {
    p_weights: Object.fromEntries(FACTORS.map((f) => [f, parsed.data[f] / 100])),
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't save the weights. Try again.") };
  updateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true, message: "Saved. New recommendations use these weights straight away." };
}

export async function sendQueuedNow(): Promise<ActionResult> {
  const ctx = await getAuthContext();
  if (!ctx || ctx.accountStatus !== "active" || !ctx.roles.includes("admin"))
    return { ok: false, error: "Only an administrator can do this." };
  const { processOutbox } = await import("@/services/notifications/outbox");
  try {
    const run = await processOutbox(25);
    revalidatePath("/admin/settings");
    if (run.configured.length === 0) return { ok: false, error: "No email or SMS provider is configured yet." };
    return { ok: true, message: `Sent ${run.sent}, failed ${run.failed}.` };
  } catch {
    return { ok: false, error: "Delivery couldn't run. Check that SUPABASE_SECRET_KEY is set on the server." };
  }
}
