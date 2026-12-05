import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "messages")?.label };

export default function PatientMessagesPage() {
  return <PortalSectionPending role="patient" slug="messages" />;
}
