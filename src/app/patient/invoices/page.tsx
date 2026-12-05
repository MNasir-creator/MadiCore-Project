import type { Metadata } from "next";
import { FlaskConical, Receipt } from "lucide-react";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { MetricTile } from "@/components/portal/dashboard-panel";
import { formatClinicDate, formatPKR } from "@/lib/format";
import { getMyInvoices } from "@/services/patients/queries";

export const metadata: Metadata = { title: "Billing" };

const STATUS = {
  unpaid: { label: "Unpaid", tone: "danger" as const },
  partially_paid: { label: "Partly paid", tone: "neutral" as const },
  paid: { label: "Paid", tone: "success" as const },
  void: { label: "Cancelled", tone: "outline" as const },
};

export default async function PatientInvoicesPage() {
  const invoices = await getMyInvoices();
  const open = invoices.filter((i) => i.payment_status === "unpaid" || i.payment_status === "partially_paid");
  const outstanding = open.reduce((s, i) => s + Number(i.total) - Number(i.amount_paid), 0);
  const paid = invoices.reduce((s, i) => s + Number(i.amount_paid), 0);

  return (
    <>
      <PortalHeading
        title="Billing"
        lead="Invoices are issued when you book. Pay at the clinic; payments are recorded by clinic staff."
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <MetricTile label="Outstanding" value={formatPKR(outstanding)} />
        <MetricTile label="Paid to date" value={formatPKR(paid)} />
        <MetricTile label="Invoices" value={invoices.length} />
      </div>
      {invoices.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No invoices yet"
          description="When you book an appointment, its invoice appears here."
        />
      ) : (
        <ul className="grid gap-4">
          {invoices.map((inv) => {
            const status = STATUS[inv.payment_status];
            const balance = Number(inv.total) - Number(inv.amount_paid);
            return (
              <li key={inv.id} className="rounded-panel border border-line bg-paper p-5 shadow-panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold">{inv.invoice_number}</p>
                    <p className="text-sm text-ink-600">
                      Issued {formatClinicDate(inv.issued_at)}
                      {inv.due_date ? `, due ${formatClinicDate(inv.due_date)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {inv.is_demo ? (
                      <Badge tone="neutral">
                        <FlaskConical aria-hidden="true" /> Demo
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <table className="mt-4 w-full text-sm">
                  <caption className="sr-only">Items on {inv.invoice_number}</caption>
                  <thead>
                    <tr className="border-b border-line text-left text-ink-600">
                      <th scope="col" className="py-1.5 font-semibold">
                        Item
                      </th>
                      <th scope="col" className="py-1.5 text-right font-semibold">
                        Qty
                      </th>
                      <th scope="col" className="py-1.5 text-right font-semibold">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.invoice_items.map((item) => (
                      <tr key={item.id} className="border-b border-line">
                        <td className="py-2">{item.description}</td>
                        <td className="py-2 text-right tabular-nums">{item.quantity}</td>
                        <td className="py-2 text-right tabular-nums">{formatPKR(Number(item.total))}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={2} className="pt-2 text-right font-semibold">
                        Total
                      </th>
                      <td className="pt-2 text-right font-bold tabular-nums">{formatPKR(Number(inv.total))}</td>
                    </tr>
                    <tr>
                      <th scope="row" colSpan={2} className="text-right font-normal text-ink-600">
                        Paid
                      </th>
                      <td className="text-right text-ink-600 tabular-nums">{formatPKR(Number(inv.amount_paid))}</td>
                    </tr>
                    {inv.payment_status !== "void" ? (
                      <tr>
                        <th scope="row" colSpan={2} className="text-right font-semibold">
                          Balance
                        </th>
                        <td className="text-right font-bold tabular-nums">{formatPKR(balance)}</td>
                      </tr>
                    ) : null}
                  </tfoot>
                </table>
                {inv.payments.length > 0 ? (
                  <p className="mt-3 text-sm text-ink-600">
                    Payments:{" "}
                    {inv.payments
                      .map(
                        (p) =>
                          `${formatPKR(Number(p.amount))} by ${p.method.replace("_", " ")} on ${formatClinicDate(p.paid_at)}`,
                      )
                      .join("; ")}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
