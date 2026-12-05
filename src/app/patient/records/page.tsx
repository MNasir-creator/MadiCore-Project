import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "records")?.label };

export default function PatientRecordsPage() {
  return <PortalSectionPending role="patient" slug="records" />;
}
