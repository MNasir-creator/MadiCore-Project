import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "settings")?.label };

export default function AdminSettingsPage() {
  return <PortalSectionPending role="admin" slug="settings" />;
}
