import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "appointments")?.label };

export default function DoctorAppointmentsPage() {
  return <PortalSectionPending role="doctor" slug="appointments" />;
}
