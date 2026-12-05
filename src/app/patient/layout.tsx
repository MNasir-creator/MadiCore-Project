import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/portal-shell";
import { PreviewBanner } from "@/components/portal/portal-page";

export const metadata: Metadata = {
  title: { template: "%s · Patient · MediCore", default: "Patient portal" },
  robots: { index: false, follow: false },
};

export default function PatientLayout({ children }: LayoutProps<"/patient">) {
  return (
    <PortalShell role="patient">
      <PreviewBanner role="patient" />
      {children}
    </PortalShell>
  );
}
