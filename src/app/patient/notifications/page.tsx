import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "notifications")?.label };

export default function PatientNotificationsPage() {
  return <PortalSectionPending role="patient" slug="notifications" />;
}
