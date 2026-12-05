import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "availability")?.label };

export default function DoctorAvailabilityPage() {
  return <PortalSectionPending role="doctor" slug="availability" />;
}
