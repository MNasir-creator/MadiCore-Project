import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "doctors")?.label };

export default function AdminDoctorsPage() {
  return <PortalSectionPending role="admin" slug="doctors" />;
}
