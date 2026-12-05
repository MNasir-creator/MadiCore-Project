import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "prescriptions")?.label };

export default function DoctorPrescriptionsPage() {
  return <PortalSectionPending role="doctor" slug="prescriptions" />;
}
