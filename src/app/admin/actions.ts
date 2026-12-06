"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { friendlyDbError } from "@/lib/actions/db-errors";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { deliverSoon } from "@/services/notifications/outbox";

/** Every action checks the role here; the database functions check it again. */
async function requireRole(...roles: ("admin" | "receptionist" | "pharmacist")[]) {
  const ctx = await getAuthContext();
  if (!ctx || ctx.accountStatus !== "active" || !roles.some((r) => ctx.roles.includes(r))) return null;
  return ctx;
}
const DENIED: ActionResult = { ok: false, error: "You don't have access to this." };
const invalid = (issues: { path: PropertyKey[]; message: string }[]): ActionResult => ({
  ok: false,
  error: issues[0]?.message ?? "Check the highlighted fields.",
  fieldErrors: fieldErrorsFrom(issues),
});
const uuid = z.uuid("Reload the page and try again.");
const reason = z.string().trim().min(3, "Give a short reason.").max(300, "Keep the reason under 300 characters.");

// --- Patients ------------------------------------------------------------------
export async function setAccountStatus(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ userId: uuid, status: z.enum(["active", "suspended"]) }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_account_status", {
    p_user_id: parsed.data.userId,
    p_status: parsed.data.status,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't change this account.") };
  revalidatePath("/admin/patients");
  return { ok: true, message: parsed.data.status === "suspended" ? "Account suspended." : "Account reactivated." };
}

// --- Appointments ----------------------------------------------------------------
export async function staffSetAppointmentStatus(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ appointmentId: uuid, status: z.enum(["confirmed", "checked_in", "completed", "no_show"]) })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "receptionist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("doctor_set_appointment_status", {
    p_appointment_id: parsed.data.appointmentId,
    p_status: parsed.data.status,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't update this appointment.") };
  deliverSoon();
  revalidatePath("/admin/appointments");
  return { ok: true };
}

export async function staffCancelAppointment(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ appointmentId: uuid, reason }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "receptionist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", {
    p_appointment_id: parsed.data.appointmentId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't cancel this appointment.") };
  deliverSoon();
  revalidatePath("/admin/appointments");
  return { ok: true, message: "Cancelled. Patient and doctor have been notified." };
}

// --- Billing -------------------------------------------------------------------------
const paymentSchema = z.object({
  invoiceId: uuid,
  amount: z.coerce.number("Enter the amount in rupees.").positive("Enter an amount above zero.").max(10_000_000),
  method: z.enum(["cash", "card", "bank_transfer", "mobile_wallet"], "Choose how they paid."),
  reference: z.string().trim().max(80, "Keep the reference under 80 characters.").optional().default(""),
});

export async function recordPayment(input: unknown): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "receptionist"))) return DENIED;
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("staff_record_payment", {
    p_invoice_id: v.invoiceId,
    p_amount: v.amount,
    p_method: v.method,
    p_reference: v.reference || undefined,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't record this payment.") };
  revalidatePath("/admin/billing");
  return { ok: true, message: "Payment recorded." };
}

export async function reversePayment(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ paymentId: uuid, reason }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("staff_reverse_payment", {
    p_payment_id: parsed.data.paymentId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't reverse this payment.") };
  revalidatePath("/admin/billing");
  return { ok: true, message: "Payment reversed." };
}

export async function voidInvoice(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ invoiceId: uuid, reason }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("staff_void_invoice", {
    p_invoice_id: parsed.data.invoiceId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't void this invoice.") };
  revalidatePath("/admin/billing");
  return { ok: true, message: "Invoice voided." };
}

// --- Inventory ---------------------------------------------------------------------------
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

export async function addMedicine(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      name: text(120).min(2, "Enter the medicine name and strength."),
      genericName: text(120),
      category: text(60),
      manufacturer: text(120),
      reorderLevel: z.coerce.number("Enter a number.").int().min(0).max(100000),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("medicines").insert({
    name: v.name,
    generic_name: v.genericName || null,
    category: v.category || null,
    manufacturer: v.manufacturer || null,
    reorder_level: v.reorderLevel,
  });
  if (error)
    return {
      ok: false,
      error: error.code === "23505" ? "This medicine is already listed." : "We couldn't add this medicine.",
    };
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Medicine added." };
}

export async function addSupplier(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ name: text(120).min(2, "Enter the supplier's name."), contactPerson: text(120), phone: text(30) })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").insert({
    name: parsed.data.name,
    contact_person: parsed.data.contactPerson || null,
    phone: parsed.data.phone || null,
  });
  if (error)
    return {
      ok: false,
      error: error.code === "23505" ? "This supplier already exists." : "We couldn't add the supplier.",
    };
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Supplier added." };
}

export async function receiveStock(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      medicineId: uuid,
      supplierId: z.union([z.literal(""), uuid]),
      batchNumber: text(40).min(1, "Enter the batch number."),
      expiryDate: z.iso.date("Enter the expiry date."),
      purchasePrice: z.coerce.number("Enter a price.").min(0).max(1_000_000),
      sellingPrice: z.coerce.number("Enter a price.").min(0).max(1_000_000),
      quantity: z.coerce.number("Enter a quantity.").int("Whole units only.").positive("Enter a quantity above zero."),
      reference: text(80),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_receive_stock", {
    p_medicine_id: v.medicineId,
    // the function accepts NULL for "no supplier"; the generated type is stricter than the SQL
    p_supplier_id: (v.supplierId || null) as string,
    p_batch_number: v.batchNumber,
    p_expiry: v.expiryDate,
    p_purchase_price: v.purchasePrice,
    p_selling_price: v.sellingPrice,
    p_quantity: v.quantity,
    p_reference: v.reference || undefined,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't record this delivery.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: `Received ${v.quantity} units.` };
}

export async function dispenseStock(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      medicineId: uuid,
      quantity: z.coerce.number("Enter a quantity.").int("Whole units only.").positive("Enter a quantity above zero."),
      reference: text(80).min(1, "Enter the prescription number or another reference."),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_dispense", {
    p_medicine_id: parsed.data.medicineId,
    p_quantity: parsed.data.quantity,
    p_reference: parsed.data.reference,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't dispense this.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: `Dispensed ${parsed.data.quantity} units (earliest expiry first).` };
}

export async function adjustStock(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      batchId: uuid,
      change: z.coerce
        .number("Enter a number.")
        .int("Whole units only.")
        .refine((n) => n !== 0, "Enter a change other than zero."),
      notes: text(200).min(3, "Explain the adjustment (for example: stock count)."),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const ctx = await requireRole("admin", "pharmacist");
  if (!ctx) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.from("inventory_transactions").insert({
    batch_id: parsed.data.batchId,
    transaction_type: "adjustment",
    quantity_change: parsed.data.change,
    notes: parsed.data.notes,
    performed_by: ctx.userId,
  });
  if (error)
    return {
      ok: false,
      error: error.code === "23514" ? "That would take the batch below zero." : "We couldn't record the adjustment.",
    };
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Adjustment recorded." };
}

export async function writeOffExpired(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ batchId: uuid }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pharmacy_write_off_expired", { p_batch_id: parsed.data.batchId });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't write this batch off.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: `Wrote off ${data ?? 0} expired units.` };
}

// --- Team ------------------------------------------------------------------------------------
export async function grantStaffRole(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
      role: z.enum(["receptionist", "pharmacist", "admin"], "Choose a role."),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_grant_staff_role", {
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't give this role.") };
  revalidatePath("/admin/settings");
  return { ok: true, message: "Role given. It applies at their next page load." };
}

export async function removeStaffRole(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ userId: uuid, role: z.enum(["receptionist", "pharmacist", "admin"]) }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_remove_staff_role", {
    p_user_id: parsed.data.userId,
    p_role: parsed.data.role,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't remove this role.") };
  revalidatePath("/admin/settings");
  return { ok: true, message: "Role removed." };
}

// --- Purchase orders ----------------------------------------------------------------------
export async function addToOrder(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      medicineId: uuid,
      quantity: z.coerce
        .number("Enter a quantity.")
        .int("Whole units only.")
        .positive("Enter a quantity above zero.")
        .max(100000),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_add_to_order", {
    p_medicine_id: parsed.data.medicineId,
    p_quantity: parsed.data.quantity,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't add this to the order.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: `Added ${parsed.data.quantity} to the order.` };
}

export async function removeOrderItem(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ itemId: uuid }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_remove_order_item", { p_item_id: parsed.data.itemId });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't remove this line.") };
  revalidatePath("/admin/inventory");
  return { ok: true };
}

export async function placeOrder(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ orderId: uuid, supplierId: uuid.or(z.literal("")), notes: text(500) }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!parsed.data.supplierId) return { ok: false, error: "Choose a supplier." };
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_place_order", {
    p_order_id: parsed.data.orderId,
    p_supplier_id: parsed.data.supplierId,
    p_notes: parsed.data.notes || undefined,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't place this order.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Order placed. Receive each line here when the delivery arrives." };
}

export async function cancelOrder(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ orderId: uuid }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_cancel_order", { p_order_id: parsed.data.orderId });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't cancel this order.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Order cancelled." };
}

export async function receiveOrderItem(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      itemId: uuid,
      batchNumber: text(40).min(1, "Enter the batch number."),
      expiryDate: z.iso.date("Enter the expiry date."),
      sellingPrice: z.coerce.number("Enter the price per unit.").min(0).max(1_000_000),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  if (!(await requireRole("admin", "pharmacist"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc("pharmacy_receive_order_item", {
    p_item_id: parsed.data.itemId,
    p_batch_number: parsed.data.batchNumber,
    p_expiry: parsed.data.expiryDate,
    p_selling_price: parsed.data.sellingPrice,
  });
  if (error) return { ok: false, error: friendlyDbError(error, "We couldn't receive this line.") };
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Received into stock." };
}
