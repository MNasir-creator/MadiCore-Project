import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/portal-shell";
import { PreviewBanner } from "@/components/portal/portal-page";

export const metadata: Metadata = {
  title: { template: "%s · Admin · MediCore", default: "Admin portal" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <PortalShell role="admin">
      <PreviewBanner role="admin" />
      {children}
    </PortalShell>
  );
}
