import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { ActionButton } from "@/components/portal/action-controls";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdminSection } from "@/lib/auth/staff";
import { formatClinicDate, formatPKR } from "@/lib/format";
import { listPatients, PATIENT_PAGE } from "@/services/admin/operations";
import { setAccountStatus } from "../actions";

export const metadata: Metadata = { title: "Patients" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminPatientsPage({ searchParams }: PageProps<"/admin/patients">) {
  const ctx = await requireAdminSection("patients");
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(first(sp.page) || "1", 10) || 1);
  const { rows, total } = await listPatients(q, page);
  const pages = Math.max(1, Math.ceil(total / PATIENT_PAGE));
  const isAdmin = ctx.roles.includes("admin");
  const href = (p: number) =>
    `/admin/patients?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PortalHeading
        title="Patients"
        lead="Contact details, bookings and balances. Medical records are visible only to each patient's own doctors."
      />
      <Form action="/admin/patients" className="mb-5 flex max-w-xl gap-2">
        <label htmlFor="pq" className="sr-only">
          Search patients
        </label>
        <Input id="pq" name="q" defaultValue={q} placeholder="Name, email or phone" autoComplete="off" />
        <Button type="submit" variant="outline">
          <Search aria-hidden="true" /> Search
        </Button>
      </Form>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={q ? "No patients match" : "No patients yet"}
          description={q ? "Try part of the name, email or phone number." : "Registered patients appear here."}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-panel border border-line bg-paper shadow-panel">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line bg-apricot-50 text-ink-600">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Patient
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Contact
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Registered
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Upcoming / all
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Balance
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Account
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((p) => (
                  <tr key={p.patient_id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{p.full_name}</p>
                      {p.city ? <p className="text-ink-600">{p.city}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="break-all">{p.email}</p>
                      <p className="text-ink-600">{p.phone ?? "No phone"}</p>
                    </td>
                    <td className="px-4 py-3">{formatClinicDate(p.registered_at)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {p.upcoming} / {p.total_appointments}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {Number(p.outstanding) > 0 ? (
                        <Link
                          href={`/admin/billing?status=open&q=${encodeURIComponent(p.full_name)}`}
                          className="font-semibold text-sun-700 hover:underline"
                        >
                          {formatPKR(Number(p.outstanding))}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.account_status === "active" ? "success" : "danger"}>
                        {p.account_status === "active"
                          ? "Active"
                          : p.account_status === "suspended"
                            ? "Suspended"
                            : "Closed"}
                      </Badge>
                      {isAdmin && p.account_status !== "deactivated" ? (
                        <div className="mt-2">
                          <ActionButton
                            action={setAccountStatus}
                            payload={{
                              userId: p.user_id,
                              status: p.account_status === "active" ? "suspended" : "active",
                            }}
                            variant="ghost"
                            confirm={
                              p.account_status === "active"
                                ? `Suspend ${p.full_name}? They won't be able to sign in.`
                                : `Reactivate ${p.full_name}?`
                            }
                          >
                            {p.account_status === "active" ? "Suspend" : "Reactivate"}
                          </ActionButton>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
            <span className="text-ink-600">
              {total} patient{total === 1 ? "" : "s"}
            </span>
            <span className="flex gap-2">
              {page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={href(page - 1)}>Previous</Link>
                </Button>
              ) : null}
              {page < pages ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={href(page + 1)}>Next</Link>
                </Button>
              ) : null}
            </span>
          </nav>
        </>
      )}
    </>
  );
}
