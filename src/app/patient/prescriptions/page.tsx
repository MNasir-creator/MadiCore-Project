import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "prescriptions")?.label };

export default function PatientPrescriptionsPage() {
  return <PortalSectionPending role="patient" slug="prescriptions" />;
}
