import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "appointments")?.label };

export default function PatientAppointmentsPage() {
  return <PortalSectionPending role="patient" slug="appointments" />;
}
