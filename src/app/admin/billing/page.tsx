import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { FlaskConical, Receipt, Search } from "lucide-react";
import { ActionForm } from "@/components/portal/action-form";
import { ReasonAction } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireAdminSection } from "@/lib/auth/staff";
import { formatClinicDate, formatClinicDateTime, formatPKR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listInvoices, type PaymentStatus } from "@/services/admin/operations";
import { recordPayment, reversePayment, voidInvoice } from "../actions";

export const metadata: Metadata = { title: "Billing" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const FILTERS: { value: string; label: string; statuses: PaymentStatus[] | null }[] = [
  { value: "open", label: "Outstanding", statuses: ["unpaid", "partially_paid"] },
  { value: "paid", label: "Paid", statuses: ["paid"] },
  { value: "void", label: "Void", statuses: ["void"] },
  { value: "all", label: "All", statuses: null },
];
const STATUS: Record<PaymentStatus, { label: string; tone: "neutral" | "success" | "outline" | "teal" }> = {
  unpaid: { label: "Unpaid", tone: "neutral" },
  partially_paid: { label: "Part paid", tone: "teal" },
  paid: { label: "Paid", tone: "success" },
  void: { label: "Void", tone: "outline" },
};
const METHODS: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  mobile_wallet: "JazzCash / Easypaisa",
};

export default async function AdminBillingPage({ searchParams }: PageProps<"/admin/billing">) {
  const ctx = await requireAdminSection("billing");
  const isAdmin = ctx.roles.includes("admin");
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.value === first(sp.status)) ?? FILTERS[0]!;
  const q = first(sp.q).trim().toLowerCase().slice(0, 80);
  const demo = first(sp.demo) === "1";
  const invoices = (await listInvoices(filter.statuses, demo)).filter(
    (i) => !q || i.invoice_number.toLowerCase().includes(q) || (i.patient?.name ?? "").toLowerCase().includes(q),
  );
  const outstanding = invoices
    .filter((i) => i.payment_status === "unpaid" || i.payment_status === "partially_paid")
    .reduce((s, i) => s + Number(i.total) - Number(i.amount_paid), 0);
  const href = (p: Record<string, string>) =>
    `/admin/billing?${new URLSearchParams({ status: filter.value, ...(q ? { q } : {}), ...(demo ? { demo: "1" } : {}), ...p })}`;

  return (
    <>
      <PortalHeading
        title="Billing"
        lead="Invoices are created automatically when patients book. Record payments at the desk; totals and status are worked out by the database."
        action={
          isAdmin ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/reports">Export CSV</Link>
            </Button>
          ) : undefined
        }
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Invoice status" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={href({ status: f.value })}
              aria-current={f.value === filter.value ? "true" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 text-sm font-semibold",
                f.value === filter.value
                  ? "border-teal-600 bg-teal-50 text-teal-700"
                  : "border-line bg-paper text-ink-700",
              )}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <Form action="/admin/billing" className="flex gap-2">
          <input type="hidden" name="status" value={filter.value} />
          {demo ? <input type="hidden" name="demo" value="1" /> : null}
          <label htmlFor="bq" className="sr-only">
            Search invoices
          </label>
          <Input id="bq" name="q" defaultValue={q} placeholder="Patient or invoice number" className="h-9 w-64" />
          <Button type="submit" variant="outline" size="sm">
            <Search aria-hidden="true" /> Search
          </Button>
        </Form>
      </div>
      <p className="mb-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          {invoices.length} invoice{invoices.length === 1 ? "" : "s"}
          {outstanding > 0 ? (
            <>
              {" "}
              · outstanding <span className="font-semibold">{formatPKR(outstanding)}</span>
            </>
          ) : null}
        </span>
        <Link href={href({ demo: demo ? "0" : "1" })} className="font-semibold text-teal-700 hover:underline">
          {demo ? "Hide demo invoices" : "Include demo invoices"}
        </Link>
      </p>

      {invoices.length === 0 ? (
        <EmptyState icon={Receipt} title="No invoices" description="Nothing matches this filter." />
      ) : (
        <ul className="grid gap-4">
          {invoices.map((i) => {
            const balance = Number(i.total) - Number(i.amount_paid);
            const open = i.payment_status === "unpaid" || i.payment_status === "partially_paid";
            return (
              <li key={i.id} className="rounded-panel border border-line bg-paper p-5 shadow-panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold">{i.invoice_number}</p>
                    <p className="text-sm text-ink-600">
                      {i.patient?.name ?? "Patient"} · issued {formatClinicDate(i.issued_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {i.is_demo ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-apricot-100 px-2.5 py-0.5 text-xs font-semibold text-apricot-700">
                        <FlaskConical className="size-3.5" aria-hidden="true" /> Demo
                      </span>
                    ) : null}
                    <Badge tone={STATUS[i.payment_status].tone}>{STATUS[i.payment_status].label}</Badge>
                  </div>
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm sm:max-w-md">
                  <div>
                    <dt className="text-ink-600">Total</dt>
                    <dd className="font-semibold tabular-nums">{formatPKR(Number(i.total))}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-600">Paid</dt>
                    <dd className="font-semibold tabular-nums">{formatPKR(Number(i.amount_paid))}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-600">Balance</dt>
                    <dd className={cn("font-semibold tabular-nums", balance > 0 && open && "text-sun-700")}>
                      {formatPKR(open ? balance : 0)}
                    </dd>
                  </div>
                </dl>

                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-teal-700">Items and payments</summary>
                  <ul className="mt-2 grid gap-1">
                    {i.invoice_items.map((it, n) => (
                      <li key={n} className="flex justify-between gap-3">
                        <span>
                          {it.description}
                          {it.quantity > 1 ? ` × ${it.quantity}` : ""}
                        </span>
                        <span className="tabular-nums">{formatPKR(Number(it.total))}</span>
                      </li>
                    ))}
                  </ul>
                  {i.payments.length ? (
                    <ul className="mt-3 grid gap-2 border-t border-line pt-2">
                      {i.payments.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-start justify-between gap-2">
                          <span className={p.payment_status === "reversed" ? "text-ink-500 line-through" : undefined}>
                            {formatPKR(Number(p.amount))} · {METHODS[p.method] ?? p.method}
                            {p.transaction_reference ? ` · ${p.transaction_reference}` : ""} ·{" "}
                            {formatClinicDateTime(p.paid_at)}
                          </span>
                          {isAdmin && p.payment_status === "confirmed" ? (
                            <ReasonAction
                              action={reversePayment}
                              payload={{ paymentId: p.id }}
                              trigger="Reverse"
                              label="Why is this payment being reversed?"
                              submitLabel="Reverse payment"
                            />
                          ) : p.payment_status === "reversed" ? (
                            <Badge tone="outline">Reversed</Badge>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </details>

                {open ? (
                  <div className="mt-4 grid gap-3 border-t border-line pt-4 lg:grid-cols-[1fr_auto]">
                    <ActionForm
                      action={recordPayment}
                      payload={{ invoiceId: i.id }}
                      submitLabel="Record payment"
                      className="sm:grid-cols-3"
                    >
                      <div className="grid gap-1">
                        <Label htmlFor={`amt-${i.id}`}>Amount (Rs)</Label>
                        <Input
                          id={`amt-${i.id}`}
                          name="amount"
                          type="number"
                          min={1}
                          step="1"
                          defaultValue={balance}
                          inputMode="numeric"
                        />
                      </div>
                      <div className="grid gap-1">
                        <Label htmlFor={`m-${i.id}`}>Method</Label>
                        <NativeSelect id={`m-${i.id}`} name="method" defaultValue="cash">
                          {Object.entries(METHODS).map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                      <div className="grid gap-1">
                        <Label htmlFor={`r-${i.id}`}>Receipt / reference</Label>
                        <Input id={`r-${i.id}`} name="reference" maxLength={80} placeholder="Optional" />
                      </div>
                    </ActionForm>
                    {isAdmin && Number(i.amount_paid) === 0 ? (
                      <div className="self-end">
                        <ReasonAction
                          action={voidInvoice}
                          payload={{ invoiceId: i.id }}
                          trigger="Void invoice"
                          label="Why is this invoice being voided?"
                          submitLabel="Void invoice"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
