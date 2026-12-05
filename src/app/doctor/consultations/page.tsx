import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "consultations")?.label };

export default function DoctorConsultationsPage() {
  return <PortalSectionPending role="doctor" slug="consultations" />;
}
