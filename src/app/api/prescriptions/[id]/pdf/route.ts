import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { renderPrescriptionPdf } from "@/lib/pdf/prescription";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function age(dob: string | null) {
  if (!dob) return null;
  const b = new Date(`${dob}T00:00:00Z`);
  const n = new Date();
  let a = n.getUTCFullYear() - b.getUTCFullYear();
  if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate()))
    a--;
  return a;
}

/**
 * Prescription PDF, generated from the finalised database record on each request.
 * Every read runs as the signed-in user, so RLS decides who may see it (the patient, the
 * prescriber, other treating doctors, pharmacists). Drafts are never rendered. Each download is
 * audit-logged and the response is never cached.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/prescriptions/[id]/pdf">) {
  const { id } = await ctx.params;
  const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!UUID.test(id)) return notFound();
  const auth = await getAuthContext();
  if (!auth || auth.accountStatus !== "active") return notFound();

  const supabase = await createClient();
  const { data: rx } = await supabase
    .from("prescriptions")
    .select(
      "id, patient_id, doctor_id, prescription_number, status, diagnosis, instructions, finalized_at, prescription_items(medicine_name, dosage, frequency, route, duration, instructions)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!rx || (rx.status !== "finalized" && rx.status !== "void") || !rx.finalized_at) return notFound();

  const [{ data: patient }, { data: doctor }] = await Promise.all([
    supabase.from("patient_profiles").select("user_id, date_of_birth, gender").eq("id", rx.patient_id).maybeSingle(),
    supabase
      .from("doctor_directory_profiles")
      .select("display_name, professional_title")
      .eq("doctor_id", rx.doctor_id)
      .maybeSingle(),
  ]);
  const { data: person } = patient
    ? await supabase.from("profiles").select("full_name").eq("id", patient.user_id).maybeSingle()
    : { data: null };

  const bytes = await renderPrescriptionPdf({
    number: rx.prescription_number,
    status: rx.status,
    finalizedAt: rx.finalized_at,
    patientName: person?.full_name || "Patient",
    patientAge: age(patient?.date_of_birth ?? null),
    patientGender: patient?.gender && patient.gender !== "prefer_not_to_say" ? patient.gender.replace(/_/g, " ") : null,
    doctorName: doctor?.display_name ?? "Treating doctor",
    doctorTitle: doctor?.professional_title ?? "",
    diagnosis: rx.diagnosis,
    instructions: rx.instructions,
    items: rx.prescription_items.map((i) => ({
      medicine: i.medicine_name,
      dosage: i.dosage,
      frequency: i.frequency,
      route: i.route,
      duration: i.duration,
      instructions: i.instructions,
    })),
  });

  await supabase.rpc("record_access_event", {
    p_action: "prescription.download",
    p_entity_type: "prescription",
    p_entity_id: rx.id,
  });

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${rx.prescription_number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
