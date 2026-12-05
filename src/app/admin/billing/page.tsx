import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "billing")?.label };

export default function AdminBillingPage() {
  return <PortalSectionPending role="admin" slug="billing" />;
}
