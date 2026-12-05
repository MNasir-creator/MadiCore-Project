import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthCard
      title="Sign in to MediCore"
      lead="Patients, doctors and clinic staff all sign in here. You'll go to your own portal."
      footer={
        <>
          New patient?{" "}
          <Link href="/register" className="font-semibold text-teal-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthCard>
  );
}
