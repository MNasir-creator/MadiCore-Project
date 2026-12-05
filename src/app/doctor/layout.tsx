import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalAccount } from "@/components/portal/portal-account";
import { PortalShell } from "@/components/portal/portal-shell";
import { RoleGate } from "@/components/portal/role-gate";
import { PulseLoader } from "@/components/shared/pulse-loader";

export const metadata: Metadata = {
  title: { template: "%s · Doctor · MediCore", default: "Doctor portal" },
  robots: { index: false, follow: false },
};

export default function DoctorLayout({ children }: LayoutProps<"/doctor">) {
  return (
    <PortalShell
      role="doctor"
      account={
        <Suspense fallback={<div className="h-14 rounded-control bg-apricot-100" />}>
          <PortalAccount />
        </Suspense>
      }
    >
      <Suspense fallback={<PulseLoader label="Checking your access" />}>
        <RoleGate portal="doctor">{children}</RoleGate>
      </Suspense>
    </PortalShell>
  );
}
