import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/portal-shell";
import { PreviewBanner } from "@/components/portal/portal-page";

export const metadata: Metadata = {
  title: { template: "%s · Doctor · MediCore", default: "Doctor portal" },
  robots: { index: false, follow: false },
};

export default function DoctorLayout({ children }: LayoutProps<"/doctor">) {
  return (
    <PortalShell role="doctor">
      <PreviewBanner role="doctor" />
      {children}
    </PortalShell>
  );
}
