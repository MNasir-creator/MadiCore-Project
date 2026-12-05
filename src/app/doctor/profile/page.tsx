import type { Metadata } from "next";
import { PortalSectionPending } from "@/components/portal/portal-page";
import { findNavItem } from "@/lib/navigation";

export const metadata: Metadata = { title: findNavItem("doctor", "profile")?.label };

export default function DoctorProfilePage() {
  return <PortalSectionPending role="doctor" slug="profile" />;
}
