import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { configuredProviders, toE164 } from "@/lib/notifications/providers";
import { renderTemplate } from "@/lib/notifications/templates";

export interface OutboxRun {
  configured: string[];
  claimed: number;
  sent: number;
  failed: number;
}

/**
 * Sends queued email/SMS notifications. Only channels with a configured provider are claimed;
 * the rest stay queued. Uses the secret key, so it runs on the server only.
 */
export async function processOutbox(limit = 25): Promise<OutboxRun> {
  const providers = configuredProviders();
  const run: OutboxRun = { configured: providers.map((p) => p.channel), claimed: 0, sent: 0, failed: 0 };
  if (providers.length === 0 || !process.env.SUPABASE_SECRET_KEY) return run;

  const supabase = createAdminClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://madicoreproject.vercel.app";
  const { data: rows, error } = await supabase.rpc("outbox_claim", {
    p_channels: providers.map((p) => p.channel),
    p_limit: limit,
  });
  if (error) throw new Error(`Outbox claim failed: ${error.message}`);
  run.claimed = rows?.length ?? 0;

  for (const row of rows ?? []) {
    const provider = providers.find((p) => p.channel === row.channel)!;
    const payload = (row.payload ?? {}) as Record<string, unknown>;
    const to = row.channel === "sms" ? toE164(row.recipient_phone) : row.recipient_email;
    let ok = false;
    let err: string | null = null;
    if (!to) err = row.channel === "sms" ? "No valid mobile number" : "No email address";
    else {
      try {
        const message = renderTemplate(row.template_key, {
          recipientName: row.recipient_name,
          appointmentStartsAt: row.appointment_starts_at,
          doctorName: row.doctor_name,
          link: typeof payload.link === "string" ? payload.link : null,
          siteUrl,
        });
        await provider.send(to, message);
        ok = true;
      } catch (e) {
        // Keep provider errors short and free of addresses.
        err = (e instanceof Error ? e.message : String(e)).replace(/\S+@\S+/g, "[address]").slice(0, 300);
      }
    }
    await supabase.rpc("outbox_complete", { p_id: row.id, p_ok: ok, p_error: err ?? undefined });
    if (ok) run.sent++;
    else run.failed++;
  }
  return run;
}

/** Sends queued notifications after the response has gone out, so the user never waits. */
export function deliverSoon() {
  if (!process.env.SUPABASE_SECRET_KEY || configuredProviders().length === 0) return;
  after(async () => {
    try {
      await processOutbox(10);
    } catch (e) {
      console.error("Notification delivery failed:", e instanceof Error ? e.message : e);
    }
  });
}
