import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "patients")?.label };

export default function AdminPatientsPage() {
  return <PortalSectionPending role="admin" slug="patients" />;
}
