import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "messages")?.label };

export default function DoctorMessagesPage() {
  return <PortalSectionPending role="doctor" slug="messages" />;
}
