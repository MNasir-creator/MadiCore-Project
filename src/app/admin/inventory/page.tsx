import type { Metadata } from "next";
import Link from "next/link";
import { Boxes } from "lucide-react";
import { ActionButton } from "@/components/portal/action-controls";
import { ActionForm } from "@/components/portal/action-form";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { requireAdminSection } from "@/lib/auth/staff";
import { formatClinicDate, formatClinicDateTime, formatPKR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getInventory, getPurchaseOrders } from "@/services/admin/operations";
import {
  addMedicine,
  addSupplier,
  addToOrder,
  adjustStock,
  cancelOrder,
  dispenseStock,
  placeOrder,
  receiveOrderItem,
  receiveStock,
  removeOrderItem,
  writeOffExpired,
} from "../actions";

export const metadata: Metadata = { title: "Inventory" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const VIEWS = [
  { value: "all", label: "All medicines" },
  { value: "low", label: "Low stock" },
  { value: "expiry", label: "Expiry alerts" },
] as const;
const TXN: Record<string, string> = {
  purchase: "Received",
  dispense: "Dispensed",
  adjustment: "Adjusted",
  return: "Returned",
  expiry_writeoff: "Written off",
};

function F({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export default async function AdminInventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdminSection("inventory");
  const sp = await searchParams;
  const view = VIEWS.find((v) => v.value === first(sp.view))?.value ?? "all";
  const [{ medicines, suppliers, transactions, today }, orders] = await Promise.all([
    getInventory(),
    getPurchaseOrders(),
  ]);
  const draft = orders.find((o) => o.status === "draft");
  const open = orders.filter((o) => o.status === "ordered");
  const onOrder = new Set([...(draft?.items ?? []), ...open.flatMap((o) => o.items)].map((i) => i.medicine_id));
  const shown = medicines.filter((m) =>
    view === "low" ? m.low : view === "expiry" ? m.expiringSoon || m.expiredStock : true,
  );

  return (
    <>
      <PortalHeading
        title="Inventory"
        lead="Stock is worked out from a ledger of every delivery, dispense and adjustment, so it can't drift. Dispensing always uses the batch that expires first."
      />

      <nav aria-label="Inventory view" className="mb-5 flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.value}
            href={`/admin/inventory?view=${v.value}`}
            aria-current={v.value === view ? "true" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-semibold",
              v.value === view ? "border-teal-600 bg-teal-50 text-teal-700" : "border-line bg-paper text-ink-700",
            )}
          >
            {v.label}
            {v.value === "low" ? ` (${medicines.filter((m) => m.low).length})` : ""}
            {v.value === "expiry" ? ` (${medicines.filter((m) => m.expiringSoon || m.expiredStock).length})` : ""}
          </Link>
        ))}
      </nav>

      <div className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <section aria-label="Medicines">
          {shown.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title={medicines.length ? "Nothing to show here" : "No medicines yet"}
              description={
                medicines.length ? "No medicines match this view." : "Add a medicine, then record its first delivery."
              }
            />
          ) : (
            <ul className="grid gap-3">
              {shown.map((m) => (
                <li key={m.id} className="rounded-panel border border-line bg-paper p-4 shadow-panel">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-sm text-ink-600">
                        {[m.generic_name, m.category, m.manufacturer].filter(Boolean).join(" · ") || "No details"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {m.low ? <Badge tone="danger">Low stock</Badge> : null}
                      {m.expiredStock ? <Badge tone="danger">Expired batch</Badge> : null}
                      {m.expiringSoon ? <Badge tone="neutral">Expiring soon</Badge> : null}
                      <span className="text-right">
                        <span className="block font-display text-2xl font-bold tabular-nums">{m.inDate}</span>
                        <span className="block text-xs text-ink-600">in date · reorder at {m.reorder_level}</span>
                      </span>
                    </div>
                  </div>
                  <ActionForm
                    action={addToOrder}
                    payload={{ medicineId: m.id }}
                    submitLabel={onOrder.has(m.id) ? "Add more to order" : "Reorder"}
                    variant={m.low ? "primary" : "outline"}
                    pendingLabel="Adding…"
                    resetOnSuccess={false}
                    className="mt-3 max-w-xs"
                  >
                    <div className="grid gap-1">
                      <Label htmlFor={`ro-${m.id}`}>Units</Label>
                      <Input
                        id={`ro-${m.id}`}
                        name="quantity"
                        type="number"
                        min={1}
                        step="1"
                        defaultValue={Math.max(m.reorder_level * 2 - m.inDate, m.reorder_level)}
                        className="h-9"
                      />
                    </div>
                  </ActionForm>
                  {onOrder.has(m.id) ? <p className="mt-1 text-xs font-semibold text-teal-700">On order</p> : null}
                  {m.batches.length ? (
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer font-semibold text-teal-700">
                        {m.batches.length} batch{m.batches.length === 1 ? "" : "es"} with stock
                      </summary>
                      <ul className="mt-2 grid gap-2">
                        {m.batches.map((b) => (
                          <li key={b.batch_id} className="rounded-control bg-apricot-50 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span>
                                <span className="font-semibold">{b.batch_number}</span> · {b.quantity} units · expires{" "}
                                <span className={b.is_expired ? "font-semibold text-coral-600" : undefined}>
                                  {formatClinicDate(`${b.expiry_date}T12:00:00Z`)}
                                </span>{" "}
                                · sells at {formatPKR(Number(b.selling_price))}
                              </span>
                              {b.is_expired ? (
                                <ActionButton
                                  action={writeOffExpired}
                                  payload={{ batchId: b.batch_id }}
                                  variant="danger"
                                  confirm={`Write off ${b.quantity} expired units of batch ${b.batch_number}?`}
                                >
                                  Write off
                                </ActionButton>
                              ) : null}
                            </div>
                            <ActionForm
                              action={adjustStock}
                              payload={{ batchId: b.batch_id }}
                              submitLabel="Record adjustment"
                              variant="outline"
                              className="mt-2 sm:grid-cols-[8rem_1fr]"
                            >
                              <F id={`ch-${b.batch_id}`} label="Change (+/−)">
                                <Input id={`ch-${b.batch_id}`} name="change" type="number" step="1" placeholder="-2" />
                              </F>
                              <F id={`nt-${b.batch_id}`} label="Reason">
                                <Input
                                  id={`nt-${b.batch_id}`}
                                  name="notes"
                                  maxLength={200}
                                  placeholder="Stock count on 5 Dec"
                                />
                              </F>
                            </ActionForm>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          <Panel className="mt-5">
            <PanelHeader title="Recent stock movements" />
            {transactions.length === 0 ? (
              <p className="text-sm text-ink-600">No movements yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-ink-600">
                    <tr>
                      <th scope="col" className="py-2 font-semibold">
                        When
                      </th>
                      <th scope="col" className="py-2 font-semibold">
                        Medicine / batch
                      </th>
                      <th scope="col" className="py-2 font-semibold">
                        Movement
                      </th>
                      <th scope="col" className="py-2 text-right font-semibold">
                        Units
                      </th>
                      <th scope="col" className="py-2 font-semibold">
                        Reference
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2">{formatClinicDateTime(t.created_at)}</td>
                        <td className="py-2">
                          {t.medicine} <span className="text-ink-600">({t.batch})</span>
                        </td>
                        <td className="py-2">{TXN[t.transaction_type] ?? t.transaction_type}</td>
                        <td className={cn("py-2 text-right tabular-nums", t.quantity_change < 0 && "text-coral-600")}>
                          {t.quantity_change > 0 ? "+" : ""}
                          {t.quantity_change}
                        </td>
                        <td className="py-2 text-ink-600">{t.reference_number ?? t.notes ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </section>

        <aside className="grid content-start gap-5">
          <Panel tone="apricot">
            <PanelHeader
              title="Orders"
              description="Tap Reorder on any medicine to add it here, then place the order with a supplier."
            />
            {!draft && open.length === 0 ? <p className="text-sm text-ink-600">Nothing on order.</p> : null}
            {draft ? (
              <div className="grid gap-3 rounded-control bg-paper p-3">
                <p className="font-semibold">
                  New order{" "}
                  <span className="font-normal text-ink-600">({draft.items.length} medicines, not sent yet)</span>
                </p>
                <ul className="grid gap-1.5 text-sm">
                  {draft.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2">
                      <span>
                        {i.medicine} <span className="text-ink-600">× {i.quantity}</span>
                      </span>
                      <ActionButton
                        action={removeOrderItem}
                        payload={{ itemId: i.id }}
                        variant="ghost"
                        pendingLabel="…"
                      >
                        Remove
                      </ActionButton>
                    </li>
                  ))}
                </ul>
                <p className="text-sm">
                  Estimated cost:{" "}
                  <span className="font-semibold">
                    {formatPKR(draft.items.reduce((s, i) => s + i.quantity * Number(i.unit_cost), 0))}
                  </span>
                </p>
                <ActionForm
                  action={placeOrder}
                  payload={{ orderId: draft.id }}
                  submitLabel="Place order"
                  pendingLabel="Placing…"
                >
                  <F id="po-sup" label="Supplier">
                    <NativeSelect id="po-sup" name="supplierId" defaultValue="">
                      <option value="">Choose a supplier</option>
                      {suppliers.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </F>
                  <F id="po-notes" label="Note for the supplier (optional)">
                    <Input id="po-notes" name="notes" maxLength={500} />
                  </F>
                </ActionForm>
                <ActionButton
                  action={cancelOrder}
                  payload={{ orderId: draft.id }}
                  variant="ghost"
                  confirm="Discard this draft order?"
                >
                  Discard draft
                </ActionButton>
              </div>
            ) : null}
            {open.map((o) => (
              <div key={o.id} className="mt-3 grid gap-2 rounded-control bg-paper p-3">
                <p className="font-semibold">
                  {o.order_number}{" "}
                  <span className="font-normal text-ink-600">
                    to {o.supplier ?? "supplier"}, placed {o.ordered_at ? formatClinicDate(o.ordered_at) : ""}
                  </span>
                </p>
                <ul className="grid gap-3 text-sm">
                  {o.items.map((i) => (
                    <li key={i.id} className="border-t border-line pt-2">
                      <p>
                        {i.medicine} <span className="text-ink-600">× {i.quantity}</span>
                        {i.received_quantity >= i.quantity ? (
                          <Badge tone="success" className="ml-2">
                            Received
                          </Badge>
                        ) : null}
                      </p>
                      {i.received_quantity < i.quantity ? (
                        <ActionForm
                          action={receiveOrderItem}
                          payload={{ itemId: i.id }}
                          submitLabel="Receive into stock"
                          variant="outline"
                          className="mt-2"
                        >
                          <div className="grid grid-cols-3 gap-2">
                            <F id={`rb-${i.id}`} label="Batch">
                              <Input id={`rb-${i.id}`} name="batchNumber" maxLength={40} className="h-9" />
                            </F>
                            <F id={`re-${i.id}`} label="Expiry">
                              <Input id={`re-${i.id}`} name="expiryDate" type="date" min={today} className="h-9" />
                            </F>
                            <F id={`rp-${i.id}`} label="Price (Rs)">
                              <Input
                                id={`rp-${i.id}`}
                                name="sellingPrice"
                                type="number"
                                min={0}
                                step="0.01"
                                className="h-9"
                              />
                            </F>
                          </div>
                        </ActionForm>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <ActionButton
                  action={cancelOrder}
                  payload={{ orderId: o.id }}
                  variant="ghost"
                  confirm={`Cancel ${o.order_number}?`}
                >
                  Cancel order
                </ActionButton>
              </div>
            ))}
          </Panel>

          <Panel>
            <PanelHeader title="Dispense" description="Earliest expiry first; expired stock is never used." />
            {medicines.length ? (
              <ActionForm action={dispenseStock} submitLabel="Dispense">
                <F id="d-med" label="Medicine">
                  <NativeSelect id="d-med" name="medicineId">
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.inDate})
                      </option>
                    ))}
                  </NativeSelect>
                </F>
                <F id="d-qty" label="Units">
                  <Input id="d-qty" name="quantity" type="number" min={1} step="1" />
                </F>
                <F id="d-ref" label="Prescription number or reference">
                  <Input id="d-ref" name="reference" maxLength={80} placeholder="RX-202612-000001" />
                </F>
              </ActionForm>
            ) : (
              <p className="text-sm text-ink-600">Add a medicine first.</p>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Receive a delivery" />
            {medicines.length ? (
              <ActionForm action={receiveStock} submitLabel="Add to stock">
                <F id="r-med" label="Medicine">
                  <NativeSelect id="r-med" name="medicineId">
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </NativeSelect>
                </F>
                <F id="r-sup" label="Supplier">
                  <NativeSelect id="r-sup" name="supplierId" defaultValue="">
                    <option value="">Not recorded</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </NativeSelect>
                </F>
                <div className="grid grid-cols-2 gap-3">
                  <F id="r-batch" label="Batch number">
                    <Input id="r-batch" name="batchNumber" maxLength={40} />
                  </F>
                  <F id="r-exp" label="Expiry date">
                    <Input id="r-exp" name="expiryDate" type="date" min={today} />
                  </F>
                  <F id="r-qty" label="Units">
                    <Input id="r-qty" name="quantity" type="number" min={1} step="1" />
                  </F>
                  <F id="r-ref" label="Purchase order">
                    <Input id="r-ref" name="reference" maxLength={80} />
                  </F>
                  <F id="r-cost" label="Cost per unit (Rs)">
                    <Input id="r-cost" name="purchasePrice" type="number" min={0} step="0.01" />
                  </F>
                  <F id="r-sell" label="Price per unit (Rs)">
                    <Input id="r-sell" name="sellingPrice" type="number" min={0} step="0.01" />
                  </F>
                </div>
              </ActionForm>
            ) : (
              <p className="text-sm text-ink-600">Add a medicine first.</p>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Add a medicine" />
            <ActionForm action={addMedicine} submitLabel="Add medicine" variant="outline">
              <F id="m-name" label="Name and strength">
                <Input id="m-name" name="name" maxLength={120} placeholder="Amoxicillin 500 mg capsules" />
              </F>
              <F id="m-gen" label="Generic name">
                <Input id="m-gen" name="genericName" maxLength={120} />
              </F>
              <div className="grid grid-cols-2 gap-3">
                <F id="m-cat" label="Category">
                  <Input id="m-cat" name="category" maxLength={60} placeholder="Antibiotic" />
                </F>
                <F id="m-re" label="Reorder at">
                  <Input id="m-re" name="reorderLevel" type="number" min={0} step="1" defaultValue={10} />
                </F>
              </div>
              <F id="m-man" label="Manufacturer">
                <Input id="m-man" name="manufacturer" maxLength={120} />
              </F>
            </ActionForm>
          </Panel>

          <Panel>
            <PanelHeader title="Add a supplier" />
            <ActionForm action={addSupplier} submitLabel="Add supplier" variant="outline">
              <F id="s-name" label="Supplier name">
                <Input id="s-name" name="name" maxLength={120} />
              </F>
              <div className="grid grid-cols-2 gap-3">
                <F id="s-contact" label="Contact person">
                  <Input id="s-contact" name="contactPerson" maxLength={120} />
                </F>
                <F id="s-phone" label="Phone">
                  <Input id="s-phone" name="phone" maxLength={30} />
                </F>
              </div>
            </ActionForm>
          </Panel>
        </aside>
      </div>
    </>
  );
}
