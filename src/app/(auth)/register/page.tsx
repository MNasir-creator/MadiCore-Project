import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { PatientRegistrationForm } from "./patient-registration-form";

export const metadata: Metadata = { title: "Create patient account" };

export default function RegisterPage() {
  return (
    <AuthCard
      wide
      title="Create your patient account"
      lead={
        <>
          Book appointments and keep your records in one place. Are you a doctor?{" "}
          <Link href="/register/doctor" className="font-semibold text-teal-600 hover:underline">
            Apply to join instead
          </Link>
          .
        </>
      }
      footer={
        <>
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-teal-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <PatientRegistrationForm />
    </AuthCard>
  );
}
