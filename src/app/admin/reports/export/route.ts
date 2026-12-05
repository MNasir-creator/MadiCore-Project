import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { addDays, karachiMidnight } from "@/services/doctors/portal";
import { patientNames } from "@/services/admin/operations";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["appointments", "invoices", "payments", "stock"] as const;
type Kind = (typeof KINDS)[number];
const local = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date(iso))
    .replace(",", "");

/** CSV exports for administrators. Reads run as the admin (RLS applies) and each export is audited. */
export async function GET(req: NextRequest) {
  const auth = await getAuthContext();
  if (!auth || auth.accountStatus !== "active" || !auth.roles.includes("admin"))
    return new NextResponse("Not found", { status: 404 });

  const sp = req.nextUrl.searchParams;
  const kind = KINDS.find((k) => k === sp.get("kind")) as Kind | undefined;
  if (!kind) return new NextResponse("Unknown report", { status: 400 });
  const to = DATE.test(sp.get("to") ?? "")
    ? sp.get("to")!
    : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : addDays(to, -30);
  if (from > to) return new NextResponse("The start date is after the end date.", { status: 400 });
  const start = karachiMidnight(from).toISOString();
  const end = karachiMidnight(addDays(to, 1)).toISOString();

  const supabase = await createClient();
  let csv = "";
  if (kind === "appointments") {
    const { data } = await supabase
      .from("appointments")
      .select("id, starts_at, ends_at, patient_id, doctor_id, appointment_type, status, is_demo, cancellation_reason")
      .gte("starts_at", start)
      .lt("starts_at", end)
      .order("starts_at")
      .limit(10000);
    const rows = data ?? [];
    const [names, docs] = await Promise.all([
      patientNames(rows.map((r) => r.patient_id)),
      supabase
        .from("doctor_directory_profiles")
        .select("doctor_id, display_name")
        .in("doctor_id", [...new Set(rows.map((r) => r.doctor_id))]),
    ]);
    const doc = new Map((docs.data ?? []).map((d) => [d.doctor_id, d.display_name]));
    csv = toCsv(
      [
        "Starts (PKT)",
        "Ends (PKT)",
        "Patient",
        "Doctor",
        "Visit type",
        "Status",
        "Demo booking",
        "Cancellation reason",
        "Appointment ID",
      ],
      rows.map((r) => [
        local(r.starts_at),
        local(r.ends_at),
        names.get(r.patient_id)?.name ?? "",
        doc.get(r.doctor_id) ?? "",
        r.appointment_type === "online" ? "Online" : "In clinic",
        r.status,
        r.is_demo ? "yes" : "no",
        r.cancellation_reason ?? "",
        r.id,
      ]),
    );
  } else if (kind === "invoices") {
    const { data } = await supabase
      .from("invoices")
      .select(
        "invoice_number, issued_at, patient_id, subtotal, tax, discount, total, amount_paid, payment_status, is_demo",
      )
      .gte("issued_at", start)
      .lt("issued_at", end)
      .order("issued_at")
      .limit(10000);
    const names = await patientNames((data ?? []).map((r) => r.patient_id));
    csv = toCsv(
      [
        "Invoice",
        "Issued (PKT)",
        "Patient",
        "Subtotal",
        "Tax",
        "Discount",
        "Total",
        "Paid",
        "Balance",
        "Status",
        "Demo",
      ],
      (data ?? []).map((r) => [
        r.invoice_number,
        local(r.issued_at),
        names.get(r.patient_id)?.name ?? "",
        Number(r.subtotal),
        Number(r.tax),
        Number(r.discount),
        Number(r.total),
        Number(r.amount_paid),
        r.payment_status === "void" ? 0 : Number(r.total) - Number(r.amount_paid),
        r.payment_status,
        r.is_demo ? "yes" : "no",
      ]),
    );
  } else if (kind === "payments") {
    const { data } = await supabase
      .from("payments")
      .select(
        "paid_at, amount, method, transaction_reference, payment_status, recorded_by, invoices(invoice_number, patient_id)",
      )
      .gte("paid_at", start)
      .lt("paid_at", end)
      .order("paid_at")
      .limit(10000);
    const rows = data ?? [];
    const inv = (r: (typeof rows)[number]) => r.invoices as { invoice_number: string; patient_id: string } | null;
    const recorders = [...new Set(rows.flatMap((r) => (r.recorded_by ? [r.recorded_by] : [])))];
    const [names, people] = await Promise.all([
      patientNames(rows.flatMap((r) => (inv(r) ? [inv(r)!.patient_id] : []))),
      recorders.length
        ? supabase.from("profiles").select("id, full_name").in("id", recorders)
        : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    ]);
    const staff = new Map((people.data ?? []).map((p) => [p.id, p.full_name]));
    csv = toCsv(
      ["Paid (PKT)", "Invoice", "Patient", "Amount", "Method", "Reference", "Status", "Recorded by"],
      rows.map((r) => [
        local(r.paid_at),
        inv(r)?.invoice_number ?? "",
        inv(r) ? (names.get(inv(r)!.patient_id)?.name ?? "") : "",
        Number(r.amount),
        r.method,
        r.transaction_reference ?? "",
        r.payment_status,
        r.recorded_by ? (staff.get(r.recorded_by) ?? "") : "",
      ]),
    );
  } else {
    const { data } = await supabase.from("inventory_stock").select("*").order("medicine_name").limit(10000);
    const { data: batches } = await supabase.from("inventory_batches").select("id, purchase_price");
    const cost = new Map((batches ?? []).map((b) => [b.id, Number(b.purchase_price)]));
    csv = toCsv(
      [
        "Medicine",
        "Generic name",
        "Category",
        "Batch",
        "Expiry",
        "Expired",
        "Quantity",
        "Cost per unit",
        "Price per unit",
        "Stock value (cost)",
      ],
      (data ?? []).map((r) => [
        r.medicine_name,
        r.generic_name ?? "",
        r.category ?? "",
        r.batch_number,
        r.expiry_date,
        r.is_expired ? "yes" : "no",
        r.quantity,
        cost.get(r.batch_id!) ?? "",
        Number(r.selling_price),
        (r.quantity ?? 0) * (cost.get(r.batch_id!) ?? 0),
      ]),
    );
  }

  await supabase.rpc("record_access_event", {
    p_action: `report.export.${kind}`,
    p_entity_type: "report",
    p_entity_id: auth.userId,
  });
  const name = kind === "stock" ? `medicore-stock-${to}.csv` : `medicore-${kind}-${from}-to-${to}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
