import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("patient", "profile")?.label };

export default function PatientProfilePage() {
  return <PortalSectionPending role="patient" slug="profile" />;
}
