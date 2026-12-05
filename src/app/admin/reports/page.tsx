import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PortalHeading } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireAdminSection } from "@/lib/auth/staff";
import { clinicToday } from "@/lib/format";
import { addDays } from "@/services/doctors/portal";

export const metadata: Metadata = { title: "Reports" };

const REPORTS = [
  {
    kind: "appointments",
    title: "Appointments",
    body: "Date, time, patient, doctor, visit type and status. No clinical notes.",
  },
  { kind: "invoices", title: "Invoices", body: "Number, patient, issue date, total, paid, balance and status." },
  {
    kind: "payments",
    title: "Payments",
    body: "Every payment and reversal with method, reference and who recorded it.",
  },
  {
    kind: "stock",
    title: "Stock on hand",
    body: "Every batch with quantity, expiry and value. Ignores the dates below.",
  },
];

export default async function AdminReportsPage() {
  await requireAdminSection("reports");
  const today = clinicToday();
  return (
    <>
      <PortalHeading
        title="Reports"
        lead="Download spreadsheets (CSV) for the period you choose. Exports are logged in the audit trail; keep downloaded files private."
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {REPORTS.map((r) => (
          <li key={r.kind} className="rounded-panel border border-line bg-paper p-5 shadow-panel">
            <h2 className="text-lg font-bold">{r.title}</h2>
            <p className="mt-1 text-sm text-ink-600">{r.body}</p>
            <form method="get" action="/admin/reports/export" className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="kind" value={r.kind} />
              {r.kind !== "stock" ? (
                <>
                  <div className="grid gap-1">
                    <Label htmlFor={`${r.kind}-from`}>From</Label>
                    <Input
                      id={`${r.kind}-from`}
                      name="from"
                      type="date"
                      defaultValue={addDays(today, -30)}
                      className="h-9"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`${r.kind}-to`}>To</Label>
                    <Input id={`${r.kind}-to`} name="to" type="date" defaultValue={today} className="h-9" />
                  </div>
                </>
              ) : null}
              <Button type="submit" variant="outline" size="sm">
                <Download aria-hidden="true" /> Download CSV
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
