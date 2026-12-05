import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { MatchingWeightsForm } from "@/components/admin/matching-weights-form";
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
        <EmptyState
          icon={Construction}
          title="More settings in phase 8"
          description="Clinic details, booking policies and notification providers arrive with the rest of the admin tools."
        />
      </div>
    </>
  );
}
