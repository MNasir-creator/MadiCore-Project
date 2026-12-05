import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { FormAlert } from "@/components/auth/form-alert";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Reset password" };

const errors: Record<string, string> = {
  link_invalid: "That reset link is invalid or has expired. Request a new one below.",
  other_device: "Open the reset link in the same browser where you requested it, or request a new link here.",
};

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <AuthCard
      title="Reset your password"
      lead="Enter the email you registered with. If an account exists, we'll send a link to choose a new password."
      footer={
        <Link href="/login" className="font-semibold text-teal-600 hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense>
        <ResetError searchParams={searchParams} />
      </Suspense>
      <ForgotPasswordForm />
    </AuthCard>
  );
}

async function ResetError({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const message = typeof sp.error === "string" ? errors[sp.error] : undefined;
  return message ? (
    <FormAlert tone="error" className="mb-5">
      {message}
    </FormAlert>
  ) : null;
}
