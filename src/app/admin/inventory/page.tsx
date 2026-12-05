import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "inventory")?.label };

export default function AdminInventoryPage() {
  return <PortalSectionPending role="admin" slug="inventory" />;
}
