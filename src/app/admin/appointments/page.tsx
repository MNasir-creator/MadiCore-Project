import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "appointments")?.label };

export default function AdminAppointmentsPage() {
  return <PortalSectionPending role="admin" slug="appointments" />;
}
