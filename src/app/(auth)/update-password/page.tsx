import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { UpdatePasswordForm } from "./update-password-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function UpdatePasswordPage() {
  return (
    <AuthCard title="Choose a new password" lead="Use at least 10 characters. A short phrase is easier to remember.">
      <UpdatePasswordForm />
    </AuthCard>
  );
}
