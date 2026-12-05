import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "patients")?.label };

export default function DoctorPatientsPage() {
  return <PortalSectionPending role="doctor" slug="patients" />;
}
