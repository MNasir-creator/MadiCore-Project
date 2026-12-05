import type { Metadata } from "next";
import { MatchingWeightsForm } from "@/components/admin/matching-weights-form";
import { ActionButton } from "@/components/portal/action-controls";
import { Badge } from "@/components/ui/badge";
import { configuredProviders } from "@/lib/notifications/providers";
import { sendQueuedNow } from "./actions";
import { PortalHeading } from "@/components/portal/portal-page";
import { ActionForm } from "@/components/portal/action-form";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAuditLog, getStaff } from "@/services/admin/operations";
import { grantStaffRole, removeStaffRole } from "../actions";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireAdminSection } from "@/lib/auth/staff";
import { formatClinicDateTime } from "@/lib/format";
import { normaliseWeights } from "@/lib/matching/score";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

const ROLE_LABEL = { admin: "Administrator", receptionist: "Reception", pharmacist: "Pharmacist" } as const;
const ACTION_LABEL: Record<string, string> = {
  "doctor_application.approve": "Approved a doctor application",
  "doctor_application.reject": "Rejected a doctor application",
  "directory.set_publication": "Changed a doctor's listing",
  "appointment.cancel": "Cancelled an appointment",
  "prescription.finalize": "Finalised a prescription",
  "prescription.void": "Withdrew a prescription",
  "prescription.download": "Downloaded a prescription",
  "patient_chart.view": "Opened a patient record",
  "doctor_credential.view": "Viewed a credential document",
  "settings.matching_weights": "Changed matching weights",
  "payment.record": "Recorded a payment",
  "payment.reverse": "Reversed a payment",
  "invoice.void": "Voided an invoice",
  "role.grant": "Gave a staff role",
  "role.revoke": "Removed a staff role",
  "role.bootstrap_admin": "First administrator created",
};

export default async function AdminSettingsPage() {
  const ctx = await requireAdminSection("settings");
  const isAdmin = ctx.roles.includes("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value, updated_at")
    .eq("key", "matching.weights")
    .maybeSingle();
  const weights = normaliseWeights(data?.value);
  const { data: stats } = isAdmin ? await supabase.rpc("admin_outbox_stats") : { data: null };
  const [staff, audit] = await Promise.all([getStaff(), getAuditLog(60)]);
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
        <Panel>
          <PanelHeader
            title="Team"
            description="Give reception or pharmacy access to people who already have a confirmed MediCore account. Doctors join through the doctor application instead."
          />
          <ul className="mb-5 divide-y divide-line text-sm">
            {staff.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="font-semibold">{m.full_name}</span>
                  <span className="block text-ink-600">{m.email}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {m.roles.map((r) =>
                    r === "admin" || r === "receptionist" || r === "pharmacist" ? (
                      <span key={r} className="flex items-center gap-1">
                        <Badge tone={r === "admin" ? "teal" : "neutral"}>{ROLE_LABEL[r]}</Badge>
                        {m.user_id !== ctx.userId ? (
                          <ActionButton
                            action={removeStaffRole}
                            payload={{ userId: m.user_id, role: r }}
                            variant="ghost"
                            confirm={`Remove the ${ROLE_LABEL[r]} role from ${m.full_name}?`}
                          >
                            Remove
                          </ActionButton>
                        ) : null}
                      </span>
                    ) : null,
                  )}
                </span>
              </li>
            ))}
          </ul>
          <ActionForm action={grantStaffRole} submitLabel="Give role" className="sm:grid-cols-[1fr_12rem]">
            <div className="grid gap-1">
              <Label htmlFor="staff-email">Email of their MediCore account</Label>
              <Input id="staff-email" name="email" type="email" autoComplete="off" />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="staff-role">Role</Label>
              <NativeSelect id="staff-role" name="role" defaultValue="receptionist">
                <option value="receptionist">Reception</option>
                <option value="pharmacist">Pharmacist</option>
                <option value="admin">Administrator</option>
              </NativeSelect>
            </div>
          </ActionForm>
        </Panel>

        <Panel>
          <PanelHeader
            title="Audit log"
            description="The latest 60 sensitive actions. Entries can't be edited or deleted."
          />
          {audit.length === 0 ? (
            <p className="text-sm text-ink-600">Nothing recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-ink-600">
                  <tr>
                    <th scope="col" className="py-2 font-semibold">
                      When
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Who
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      What
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {audit.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 whitespace-nowrap">{formatClinicDateTime(a.created_at)}</td>
                      <td className="py-2">{a.actor}</td>
                      <td className="py-2">{ACTION_LABEL[a.action] ?? a.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
