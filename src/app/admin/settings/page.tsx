import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { MatchingWeightsForm } from "@/components/admin/matching-weights-form";
import { ActionButton } from "@/components/portal/action-controls";
import { Badge } from "@/components/ui/badge";
import { configuredProviders } from "@/lib/notifications/providers";
import { sendQueuedNow } from "./actions";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { getAuthContext } from "@/lib/auth/session";
import { formatClinicDateTime } from "@/lib/format";
import { normaliseWeights } from "@/lib/matching/score";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const ctx = await getAuthContext();
  const isAdmin = Boolean(ctx?.roles.includes("admin"));
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value, updated_at")
    .eq("key", "matching.weights")
    .maybeSingle();
  const weights = normaliseWeights(data?.value);
  const { data: stats } = isAdmin ? await supabase.rpc("admin_outbox_stats") : { data: null };
  const providers = configuredProviders().map((p) => p.channel);
  const count = (channel: "email" | "sms", status: string) =>
    (stats ?? [])
      .filter((s) => s.channel === channel && s.delivery_status === status)
      .reduce((a, s) => a + Number(s.total), 0);

  return (
    <>
      <PortalHeading title="Settings" lead="Clinic-wide settings. Every change is recorded in the audit log." />
      <div className="grid gap-5">
        <Panel>
          <PanelHeader
            title="Doctor matching weights"
            description={`How much each factor counts when recommending doctors on the Get matched page.${
              data?.updated_at ? ` Last changed ${formatClinicDateTime(data.updated_at)}.` : ""
            }`}
          />
          {isAdmin ? (
            <MatchingWeightsForm current={weights} />
          ) : (
            <p className="text-sm text-ink-600">Only administrators can change these weights.</p>
          )}
          <p className="mt-4 text-xs text-ink-600">
            These are product-design choices, not clinical evidence. They change the order of recommendations, never
            which doctors are shown.
          </p>
        </Panel>
        {isAdmin ? (
          <Panel>
            <PanelHeader
              title="Notification delivery"
              description="Emails and texts are sent straight after each action, with a daily catch-up run. They never contain medical details."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {(["email", "sms"] as const).map((ch) => (
                <div key={ch} className="rounded-control border border-line p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{ch === "email" ? "Email" : "SMS"}</span>
                    <Badge tone={providers.includes(ch) ? "success" : "outline"}>
                      {providers.includes(ch) ? "Connected" : "Not configured"}
                    </Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {(["pending", "sent", "failed"] as const).map((st) => (
                      <div key={st}>
                        <dt className="text-xs text-ink-600 capitalize">{st === "pending" ? "Queued" : st}</dt>
                        <dd className="font-display text-xl font-bold tabular-nums">{count(ch, st)}</dd>
                      </div>
                    ))}
                  </dl>
                  {!providers.includes(ch) ? (
                    <p className="mt-3 text-xs text-ink-600">
                      {ch === "email"
                        ? "Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM in Vercel to start sending."
                        : "SMS needs a paid provider (Twilio). Messages stay queued until it is set up."}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="mt-4">
              <ActionButton action={sendQueuedNow} payload={null} variant="outline" pendingLabel="Sending…">
                Send queued messages now
              </ActionButton>
            </div>
          </Panel>
        ) : null}
        <EmptyState
          icon={Construction}
          title="More settings in phase 8"
          description="Clinic details, booking policies and notification providers arrive with the rest of the admin tools."
        />
      </div>
    </>
  );
}
