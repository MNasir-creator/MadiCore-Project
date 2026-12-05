import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { DoctorApplicationForm } from "./doctor-application-form";

export const metadata: Metadata = { title: "Apply as a doctor" };

export default function DoctorRegisterPage() {
  return (
    <AuthCard
      wide
      title="Apply to join MediCore as a doctor"
      lead={
        <p className="flex gap-2.5">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-teal-600" aria-hidden="true" />
          <span>
            Your application stays <strong>pending verification</strong> until our team checks your licence and
            qualifications. You can&apos;t see patients or appear in search until it&apos;s approved.
          </span>
        </p>
      }
      footer={
        <>
          Looking for care?{" "}
          <Link href="/register" className="font-semibold text-teal-600 hover:underline">
            Create a patient account
          </Link>
        </>
      }
    >
      <DoctorApplicationForm />
    </AuthCard>
  );
}
