import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

/**
 * Admin-portal queries. All run as the signed-in staff member: RLS and the staff_* database
 * functions decide what each role may see. Staff never receive clinical notes.
 */

export interface Overview {
  days: number;
  from: string;
  today: string;
  patients?: number;
  new_patients?: number;
  real_doctors?: number;
  listed_doctors?: number;
  demo_doctors?: number;
  pending_applications?: number;
  appointments_today?: number;
  demo_appointments_today?: number;
  pending_confirmation?: number;
  revenue_month?: number;
  outstanding?: number;
  appointments_by_day?: { day: string; booked: number; completed: number; cancelled: number; demo: number }[];
  revenue_by_day?: { day: string; amount: number }[];
  registrations_by_week?: { week: string; patients: number }[];
  by_specialty?: { specialty: string; real: number; demo: number }[];
  visit_types?: Record<string, number>;
  medicines?: number;
  low_stock?: number;
  expiring_30?: number;
  expired_with_stock?: number;
  stock_value?: number;
  top_dispensed?: { medicine: string; quantity: number }[];
}

export async function getOverview(days = 30): Promise<Overview> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview", { p_days: days });
  if (error) throw new Error(error.message);
  return data as unknown as Overview;
}

export async function patientNames(ids: string[]) {
  const map = new Map<string, { name: string; phone: string | null }>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data } = await supabase.rpc("staff_patient_names", { p_ids: unique });
  for (const r of data ?? []) map.set(r.patient_id, { name: r.full_name, phone: r.phone });
  return map;
}

async function doctorNames(ids: string[]) {
  const map = new Map<string, string>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data } = await supabase
    .from("doctor_directory_profiles")
    .select("doctor_id, display_name")
    .in("doctor_id", unique);
  for (const d of data ?? []) map.set(d.doctor_id, d.display_name);
  return map;
}

// --- Patients ----------------------------------------------------------------
export const PATIENT_PAGE = 25;
export async function listPatients(search: string, page: number) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("staff_list_patients", {
    p_search: search || undefined,
    p_limit: PATIENT_PAGE,
    p_offset: (page - 1) * PATIENT_PAGE,
  });
  if (error) throw new Error(error.message);
  return { rows: data ?? [], total: Number(data?.[0]?.total_count ?? 0) };
}

// --- Appointments --------------------------------------------------------------
export type AppointmentStatus = Database["public"]["Enums"]["appointment_status"];
export async function listAppointments(
  from: Date,
  to: Date,
  statuses: AppointmentStatus[] | null,
  includeDemo: boolean,
) {
  const supabase = await createClient();
  let q = supabase
    .from("appointments")
    .select(
      "id, patient_id, doctor_id, appointment_type, starts_at, ends_at, status, is_demo, reason_for_visit, clinic_locations(name)",
    )
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at")
    .limit(500);
  if (statuses) q = q.in("status", statuses);
  if (!includeDemo) q = q.eq("is_demo", false);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const [patients, doctors] = await Promise.all([
    patientNames(rows.map((r) => r.patient_id)),
    doctorNames(rows.map((r) => r.doctor_id)),
  ]);
  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    patient: patients.get(r.patient_id) ?? null,
    doctorName: doctors.get(r.doctor_id) ?? "Doctor",
    canProgress: Date.parse(r.starts_at) - now <= 30 * 60_000,
  }));
}
export type AdminAppointment = Awaited<ReturnType<typeof listAppointments>>[number];

// --- Billing ---------------------------------------------------------------------
export type PaymentStatus = Database["public"]["Enums"]["payment_status"];
export async function listInvoices(statuses: PaymentStatus[] | null, includeDemo: boolean) {
  const supabase = await createClient();
  let q = supabase
    .from("invoices")
    .select(
      "id, invoice_number, patient_id, appointment_id, subtotal, tax, discount, total, amount_paid, payment_status, issued_at, due_date, is_demo, invoice_items(description, quantity, unit_price, total), payments(id, amount, method, transaction_reference, payment_status, paid_at)",
    )
    .order("issued_at", { ascending: false })
    .limit(200);
  if (statuses) q = q.in("payment_status", statuses);
  if (!includeDemo) q = q.eq("is_demo", false);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const names = await patientNames((data ?? []).map((i) => i.patient_id));
  return (data ?? []).map((i) => ({ ...i, patient: names.get(i.patient_id) ?? null }));
}
export type AdminInvoice = Awaited<ReturnType<typeof listInvoices>>[number];

// --- Inventory -------------------------------------------------------------------
export async function getInventory() {
  const supabase = await createClient();
  const [meds, stock, suppliers, txns] = await Promise.all([
    supabase.from("medicines").select("id, name, generic_name, category, manufacturer, reorder_level").order("name"),
    supabase.from("inventory_stock").select("*").order("expiry_date"),
    supabase.from("suppliers").select("id, name, contact_person, phone").order("name"),
    supabase
      .from("inventory_transactions")
      .select(
        "id, batch_id, transaction_type, quantity_change, reference_number, notes, created_at, inventory_batches(batch_number, medicines(name))",
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  const soon = new Date(`${today}T00:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 30);
  const soonIso = soon.toISOString().slice(0, 10);
  const batches = stock.data ?? [];
  const medicines = (meds.data ?? []).map((m) => {
    const mine = batches.filter((b) => b.medicine_id === m.id);
    const inDate = mine.filter((b) => !b.is_expired).reduce((s, b) => s + (b.quantity ?? 0), 0);
    return {
      ...m,
      inDate,
      low: inDate <= m.reorder_level,
      batches: mine.filter((b) => (b.quantity ?? 0) > 0),
      expiringSoon: mine.some((b) => !b.is_expired && (b.quantity ?? 0) > 0 && (b.expiry_date ?? "") <= soonIso),
      expiredStock: mine.some((b) => b.is_expired && (b.quantity ?? 0) > 0),
    };
  });
  return {
    medicines,
    suppliers: suppliers.data ?? [],
    transactions: (txns.data ?? []).map((t) => {
      const b = t.inventory_batches as { batch_number: string; medicines: { name: string } | null } | null;
      return { ...t, batch: b?.batch_number ?? "", medicine: b?.medicines?.name ?? "" };
    }),
    today,
  };
}
export type InventoryMedicine = Awaited<ReturnType<typeof getInventory>>["medicines"][number];

// --- Settings ----------------------------------------------------------------------
export async function getStaff() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_list_staff");
  return data ?? [];
}

export async function getAuditLog(limit = 60) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("id, actor_user_id, action, entity_type, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  const actors = [...new Set((data ?? []).flatMap((r) => (r.actor_user_id ? [r.actor_user_id] : [])))];
  const { data: people } = actors.length
    ? await supabase.from("profiles").select("id, full_name").in("id", actors)
    : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return (data ?? []).map((r) => ({
    ...r,
    actor: r.actor_user_id ? (names.get(r.actor_user_id) ?? "Unknown user") : "System",
  }));
}

// --- Purchase orders -----------------------------------------------------------------
export async function getPurchaseOrders() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("purchase_orders")
    .select(
      "id, order_number, status, notes, created_at, ordered_at, received_at, suppliers(name), purchase_order_items(id, medicine_id, quantity, unit_cost, received_quantity, medicines(name))",
    )
    .in("status", ["draft", "ordered", "received"])
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []).map((o) => ({
    ...o,
    supplier: (o.suppliers as { name: string } | null)?.name ?? null,
    items: o.purchase_order_items.map((i) => ({
      ...i,
      medicine: (i.medicines as { name: string } | null)?.name ?? "Medicine",
    })),
  }));
}
export type PurchaseOrder = Awaited<ReturnType<typeof getPurchaseOrders>>[number];
