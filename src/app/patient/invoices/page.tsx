import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "invoices")?.label };

export default function PatientInvoicesPage() {
  return <PortalSectionPending role="patient" slug="invoices" />;
}
