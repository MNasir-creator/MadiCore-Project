import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FileCheck2 } from "lucide-react";
import { signOut } from "../actions";
import { AuthCard } from "@/components/auth/auth-card";
import { FormAlert } from "@/components/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PulseLoader } from "@/components/shared/pulse-loader";
import { getAuthContext } from "@/lib/auth/session";
import { homePathFor } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import { formatClinicDate } from "@/lib/format";
import { CredentialUpload } from "./credential-upload";

export const metadata: Metadata = { title: "Your doctor application", robots: { index: false } };

export default function ApplicationPage() {
  return (
    <AuthCard wide title="Your doctor application">
      <Suspense fallback={<PulseLoader label="Loading your application" />}>
        <ApplicationStatus />
      </Suspense>
    </AuthCard>
  );
}

const statusCopy = {
  pending_verification: { label: "Pending verification", tone: "neutral" as const },
  approved: { label: "Approved", tone: "success" as const },
  rejected: { label: "Not approved", tone: "danger" as const },
  withdrawn: { label: "Withdrawn", tone: "outline" as const },
};

async function ApplicationStatus() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/application");

  const supabase = await createClient();
  const { data: app } = await supabase
    .from("doctor_applications")
    .select("id, professional_title, application_status, rejection_reason, created_at, specializations(name)")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) {
    const home = homePathFor(ctx);
    if (home !== "/application") redirect(home);
    return <FormAlert tone="info">We couldn&apos;t find a doctor application on this account.</FormAlert>;
  }

  const { data: docs } = await supabase
    .from("uploaded_documents")
    .select("id, storage_path, created_at")
    .eq("document_type", "doctor_credential")
    .order("created_at");

  const status = statusCopy[app.application_status];
  const specialty = (app.specializations as { name: string } | null)?.name;

  return (
    <div className="grid gap-6">
      <dl className="grid gap-4 rounded-control bg-apricot-50 p-5 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-ink-600">Status</dt>
          <dd className="mt-1">
            <Badge tone={status.tone}>{status.label}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Applying as</dt>
          <dd className="mt-1 font-semibold">
            {app.professional_title}
            {specialty ? `, ${specialty}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Submitted</dt>
          <dd className="mt-1 font-semibold">{formatClinicDate(app.created_at)}</dd>
        </div>
      </dl>

      {app.application_status === "approved" ? (
        <FormAlert tone="success">
          Your account is approved.{" "}
          <Link href="/doctor/dashboard" className="font-semibold underline">
            Open the doctor portal
          </Link>
          .
        </FormAlert>
      ) : null}
      {app.application_status === "rejected" ? (
        <FormAlert tone="error">
          <p className="font-semibold">Reason given by the reviewer</p>
          <p className="mt-1">{app.rejection_reason}</p>
        </FormAlert>
      ) : null}

      {app.application_status === "pending_verification" ? (
        <>
          <p className="text-ink-600">
            You can&apos;t see patients or appear in search until our team verifies your licence and qualifications.
            Attach your documents below to start the review.
          </p>
          <section aria-labelledby="docs-heading" className="grid gap-3">
            <h2 id="docs-heading" className="text-lg font-bold">
              Documents
            </h2>
            {docs && docs.length > 0 ? (
              <ul className="grid gap-2">
                {docs.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 text-sm">
                    <FileCheck2 className="size-4 text-pulse-700" aria-hidden="true" />
                    {d.storage_path.split("/").pop()?.replace(/^\d+-/, "")}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-600">No documents attached yet.</p>
            )}
            <CredentialUpload userId={ctx.userId} applicationId={app.id} />
          </section>
        </>
      ) : null}

      <form action={signOut} className="border-t border-line pt-5">
        <Button type="submit" variant="ghost">
          Sign out
        </Button>
      </form>
    </div>
  );
}
