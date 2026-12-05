"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";

const input = z.object({
  applicationId: z.uuid(),
  paths: z.array(z.string().min(1).max(300)).min(1).max(10),
});

/**
 * Records credential files the applicant has uploaded to private storage. Storage RLS already
 * restricted the upload to `<own user id>/<own pending application id>/`; this re-checks the
 * prefix and lets the table RLS confirm the application is theirs and still pending.
 */
export async function attachCredentialDocuments(raw: unknown): Promise<ActionResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Upload details were invalid. Try again." };
  const ctx = await getAuthContext();
  if (!ctx) return { ok: false, error: "Your session has ended. Sign in again." };

  const prefix = `${ctx.userId}/${parsed.data.applicationId}/`;
  if (!parsed.data.paths.every((p) => p.startsWith(prefix) && !p.includes(".."))) {
    return { ok: false, error: "Upload details were invalid. Try again." };
  }

  const supabase = await createClient();
  const { data: updated, error: updateError } = await supabase
    .from("doctor_applications")
    .update({ credential_document_path: prefix })
    .eq("id", parsed.data.applicationId)
    .select("id");
  if (updateError || !updated?.length) return { ok: false, error: "This application can no longer be changed." };

  const { error } = await supabase.from("uploaded_documents").insert(
    parsed.data.paths.map((storage_path) => ({
      owner_id: ctx.userId,
      bucket_id: "doctor-credentials",
      document_type: "doctor_credential",
      storage_path,
      access_classification: "confidential_clinical" as const,
    })),
  );
  if (error) return { ok: false, error: "Files uploaded, but we couldn't record them. Try again." };

  revalidatePath("/application");
  return { ok: true, message: "Documents attached. Our team will review your application." };
}
