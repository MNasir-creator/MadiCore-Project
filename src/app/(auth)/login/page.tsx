import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { FormAlert } from "@/components/auth/form-alert";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const notices: Record<string, { tone: "success" | "info"; text: string }> = {
  email_confirmed: { tone: "success", text: "Your email is confirmed. Sign in to continue." },
  signed_out: { tone: "info", text: "You've signed out." },
  password_updated: { tone: "success", text: "Password updated. Sign in with your new password." },
};
const errors: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Sign in, or request a new link.",
  account_inactive: "This account is not active. Contact the clinic.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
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
      <div className="grid gap-5">
        <Suspense>
          <LoginNotices searchParams={searchParams} />
        </Suspense>
        {/* Rendered once (not as a Suspense fallback) so typed input is never replaced. */}
        <LoginForm />
      </div>
    </AuthCard>
  );
}

async function LoginNotices({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const notice = notices[pick("notice") ?? ""];
  const error = errors[pick("error") ?? ""];
  if (!notice && !error) return null;
  return (
    <div className="grid gap-3">
      {notice ? <FormAlert tone={notice.tone}>{notice.text}</FormAlert> : null}
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
    </div>
  );
}
