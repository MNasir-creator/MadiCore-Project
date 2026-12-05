import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalAccount } from "@/components/portal/portal-account";
import { PortalShell } from "@/components/portal/portal-shell";
import { RoleGate } from "@/components/portal/role-gate";
import { PulseLoader } from "@/components/shared/pulse-loader";
import { GuestBanner } from "@/components/patient/guest-banner";

export const metadata: Metadata = {
  title: { template: "%s · Patient · MediCore", default: "Patient portal" },
  robots: { index: false, follow: false },
};

export default function PatientLayout({ children }: LayoutProps<"/patient">) {
  return (
    <PortalShell
      role="patient"
      account={
        <Suspense fallback={<div className="h-14 rounded-control bg-apricot-100" />}>
          <PortalAccount />
        </Suspense>
      }
    >
      <Suspense fallback={<PulseLoader label="Checking your access" />}>
        <RoleGate portal="patient">
          <GuestBanner />
          {children}
        </RoleGate>
      </Suspense>
    </PortalShell>
  );
}
