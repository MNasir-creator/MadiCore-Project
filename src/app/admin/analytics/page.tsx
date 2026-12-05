import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("admin", "analytics")?.label };

export default function AdminAnalyticsPage() {
  return <PortalSectionPending role="admin" slug="analytics" />;
}
